import { AppState } from "react-native";
import { t } from "@/src/i18n";
import { playChatSound } from "@/src/services/audio/chatSound";
import { uploadVoiceNote } from "@/src/services/audio/uploadVoiceNote";
import { auth } from "@/src/services/firebase";
import {
  confirmMessage,
  failMessage,
  mergeMessages,
  newLocalId,
  receiveMessage,
  resendMessage,
} from "@/src/services/chat/outgoingMessages";
import { showToast } from "@/src/services/globalToast";
import type {
  ChatMessage,
  ChatMessageEvent,
  ChatPair,
  ChatPayload,
  ChatPeer,
  ChatSide,
} from "../types/chat.types";
import { chatErrorCode, chatService } from "./chatService";
import { chatKey, isChatOpen } from "./openChat";

/**
 * Conversations livreur <-> client de la session, HORS de l'ecran : un message
 * en cours d'envoi continue si on quitte le chat, un echec s'y retrouve au
 * retour (« Touchez pour reessayer »), et une discussion deja ouverte se
 * reaffiche sans attendre.
 *
 * Regles d'envoi : architecture/chat-envoi-instantane.md.
 */

export interface ConversationState {
  /** Du plus ancien au plus recent ; les messages pas encore enregistres en dernier. */
  messages: ChatMessage[];
  /** La premiere page est arrivee. */
  loaded: boolean;
  /** Premier chargement impossible : texte a afficher avec « Réessayer ». */
  error: string | null;
  canWrite: boolean;
  peer: ChatPeer | null;
  hasMore: boolean;
  loadingMore: boolean;
}

const EMPTY: ConversationState = {
  messages: [],
  loaded: false,
  error: null,
  canWrite: true,
  peer: null,
  hasMore: false,
  loadingMore: false,
};

const REQUEST_MS = 20_000;
/** Depot d'une note vocale : 30 s, plus sa propre duree (reseau lent compris). */
const uploadMs = (durationMs: number) => 30_000 + durationMs;
/** Page plus ancienne en echec : pas de nouvel essai a chaque pixel de defilement. */
const MORE_COOLDOWN_MS = 3_000;

/**
 * Reseau mobile coupe : sans limite, Android attend indefiniment et bloque les
 * messages suivants. L'envoi est rejouable (`localId`), on peut abandonner.
 */
async function withDeadline<T>(ms: number, run: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await run(controller.signal);
  } finally {
    clearTimeout(timer);
  }
}

const loadError = (error: any): string => {
  switch (chatErrorCode(error)) {
    case "no_driver":
      return t("Aucun livreur n'est encore désigné pour cette commande.");
    case "not_participant":
    case "order_not_found":
      return t("Cette discussion n'est plus disponible.");
    default:
      return t("Impossible de charger les messages");
  }
};

function createConversation(pair: ChatPair, side: ChatSide) {
  let state = EMPTY;
  let orderId = "";
  /** Compte deconnecte : ce qui revient du reseau ne doit plus rien afficher. */
  let dropped = false;
  let refreshing: Promise<void> | null = null;
  let refreshAgain = false;
  let moreAllowedAt = 0;
  /**
   * File d'envoi : les messages arrivent au serveur dans l'ordre ou ils sont ecrits.
   * App tout juste ouverte par une notification : elle attend la session, le premier
   * message partirait sinon sans jeton.
   */
  let queue: Promise<void> = auth.authStateReady();
  const pending = new Set<string>();
  const listeners = new Set<() => void>();
  /** Notes vocales enregistrees ici : on ecoute le fichier du telephone, sans le retelecharger. */
  const files = new Map<string, string>();
  /** Notes vocales deja deposees : un nouvel essai ne les renvoie pas. */
  const uploads = new Map<string, string>();

  const set = (patch: Partial<ConversationState>) => {
    state = { ...state, ...patch };
    listeners.forEach((listener) => listener());
  };

  const update = (change: (list: ChatMessage[]) => ChatMessage[]) => {
    set({ messages: change(state.messages) });
  };

  /** Lu seulement si la conversation est sous les yeux de la personne. */
  const isSeen = () => isChatOpen(pair) && AppState.currentState === "active";

  const markRead = () => {
    if (isSeen()) chatService.markRead(orderId).catch(() => {});
  };

  const loadNewest = async () => {
    try {
      const page = await withDeadline(REQUEST_MS, (signal) =>
        chatService.getPage(orderId, undefined, signal),
      );
      // Plus d'une page manquee : l'ancienne liste ne touche plus la nouvelle,
      // on repart de celle-ci (sinon des messages manqueraient au milieu).
      const newest = page.messages[0]?.createdAt ?? "";
      const joined =
        !page.hasMore ||
        state.messages.some((m) => !m.status && page.messages.some((f) => f.id === m.id));
      const kept = joined
        ? state.messages
        : state.messages.filter((m) => !!m.status || m.createdAt > newest);
      set({
        messages: mergeMessages(kept, page.messages),
        hasMore: state.loaded && joined ? state.hasMore : page.hasMore,
        canWrite: page.canWrite,
        peer: page.peer,
        loaded: true,
        error: null,
      });
      markRead();
    } catch (e: any) {
      console.error("chat load:", e?.message || e);
      if (!state.loaded) set({ error: loadError(e) });
    }
  };

  /**
   * Relit les derniers messages : ouverture, retour au premier plan, reconnexion.
   * Demandee pendant une lecture, elle repart juste apres : partie avant la
   * reconnexion, la premiere a pu manquer le dernier message.
   */
  const refresh = (): Promise<void> => {
    if (refreshing) {
      refreshAgain = true;
      return refreshing;
    }
    refreshing = loadNewest().finally(() => {
      refreshing = null;
      if (!refreshAgain) return;
      refreshAgain = false;
      refresh();
    });
    return refreshing;
  };

  const loadMore = async (): Promise<void> => {
    const oldest = state.messages.find((m) => !m.status);
    if (!oldest || !state.hasMore || state.loadingMore || Date.now() < moreAllowedAt) return;
    set({ loadingMore: true });
    try {
      const page = await withDeadline(REQUEST_MS, (signal) =>
        chatService.getPage(orderId, oldest.createdAt, signal),
      );
      set({
        messages: mergeMessages(state.messages, page.messages),
        hasMore: page.hasMore,
        loadingMore: false,
      });
    } catch (e: any) {
      console.error("chat older:", e?.message || e);
      moreAllowedAt = Date.now() + MORE_COOLDOWN_MS;
      set({ loadingMore: false });
    }
  };

  const payloadOf = async (draft: ChatMessage, localId: string): Promise<ChatPayload> => {
    if (draft.kind === "text") return { localId, text: draft.text };
    const durationMs = draft.durationMs ?? 1;
    let audioUrl = uploads.get(localId);
    if (!audioUrl) {
      audioUrl = await withDeadline(uploadMs(durationMs), (signal) =>
        uploadVoiceNote(files.get(localId) as string, signal),
      );
      uploads.set(localId, audioUrl);
    }
    return { localId, audioUrl, durationMs };
  };

  /** Appel reseau d'un message deja affiche. Ne leve jamais. */
  const deliver = async (localId: string): Promise<void> => {
    const draft = state.messages.find((m) => m.localId === localId && m.status === "sending");
    try {
      if (!draft || dropped) return;
      const payload = await payloadOf(draft, localId);
      const message = await withDeadline(REQUEST_MS, (signal) =>
        chatService.send(draft.orderId, payload, signal),
      );
      update((list) => confirmMessage(list, localId, message));
    } catch (e: any) {
      console.error("chat send:", e?.message || e);
      if (dropped) return;
      if (chatErrorCode(e) === "chat_closed") set({ canWrite: false });
      update((list) => failMessage(list, localId));
      // Ecran quitte : la bulle « Non envoyé » ne se voit pas d'elle-meme.
      if (!isChatOpen(pair)) showToast(t("Message non envoyé, réessayez"), "error");
    } finally {
      pending.delete(localId);
    }
  };

  const enqueue = (localId: string) => {
    pending.add(localId);
    queue = queue.then(() => deliver(localId));
  };

  /** Affiche la bulle tout de suite, puis l'envoie. */
  const post = (content: Pick<ChatMessage, "kind" | "text" | "durationMs">, file?: string) => {
    const localId = newLocalId();
    if (file) files.set(localId, file);
    update((list) => [
      ...list,
      {
        ...content,
        id: localId,
        localId,
        orderId,
        author: side,
        audioUrl: null,
        createdAt: new Date().toISOString(),
        status: "sending",
      },
    ]);
    enqueue(localId);
  };

  return {
    side,
    getState: () => state,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    /** Commande depuis laquelle on ecrit : la derniere affichee. */
    setOrder: (from: string) => {
      orderId = from;
    },
    /** Ouverture, et bouton « Réessayer ». */
    open: () => {
      if (state.error) set({ error: null });
      return refresh();
    },
    refresh,
    loadMore,

    sendText: (text: string) => post({ kind: "text", text, durationMs: null }),
    sendVoice: (note: { uri: string; durationMs: number }) =>
      post({ kind: "voice", text: "", durationMs: note.durationMs }, note.uri),

    /** Tap sur une bulle « Non envoyé ». */
    retry: ({ localId, status }: ChatMessage) => {
      // Second tap avant le rendu : l'envoi est deja reparti.
      if (!localId || status !== "failed" || pending.has(localId)) return;
      update((list) => resendMessage(list, localId));
      enqueue(localId);
    },

    /** Message arrive par le socket, echo de ses propres envois compris. */
    receive: (message: ChatMessage) => {
      const mine = message.author === side;
      update((list) => receiveMessage(list, message, mine));
      if (mine || !isSeen()) return;
      playChatSound();
      markRead();
    },

    /** Fichier a ecouter : celui du telephone s'il existe, sinon l'adresse publique. */
    audioOf: (message: ChatMessage): string | null =>
      (message.localId && files.get(message.localId)) || message.audioUrl,

    drop: () => {
      dropped = true;
      listeners.clear();
    },
  };
}

export type Conversation = ReturnType<typeof createConversation>;

const conversations = new Map<string, Conversation>();

export function conversationOf(pair: ChatPair, userId: string): Conversation {
  const key = chatKey(pair) ?? "";
  let conversation = conversations.get(key);
  if (!conversation) {
    conversation = createConversation(pair, pair.driverId === userId ? "driver" : "client");
    conversations.set(key, conversation);
  }
  return conversation;
}

/** Socket `chatMessage` : rien a faire si la conversation n'a jamais ete ouverte. */
export function receiveChatMessage(event: ChatMessageEvent): void {
  conversations.get(chatKey(event) ?? "")?.receive(event.message);
}

/** Changement de compte : plus rien de l'ancien ne doit rester en memoire. */
export function clearConversations(): void {
  conversations.forEach((conversation) => conversation.drop());
  conversations.clear();
}

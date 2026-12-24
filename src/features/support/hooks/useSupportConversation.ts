"use no memo"; // langue a chaud : le React Compiler figerait les textes t() (cf. architecture/i18n.md)
import { socketService } from "@/src/services/socket";
import { useCallback, useEffect, useRef, useState } from "react";
import { supportService } from "../services/supportService";
import type {
  SupportMessage,
  SupportThread,
  SupportTopic,
} from "../types/support.types";
import { t, useLanguage } from "@/src/i18n";
import { playChatSound } from "@/src/services/audio/chatSound";
import {
  confirmMessage,
  failMessage,
  newLocalId,
  receiveMessage,
  resendMessage,
} from "@/src/services/chat/outgoingMessages";
import { showToast } from "@/src/services/globalToast";
import { setOpenSupportThread } from "../services/openSupportThread";

interface Options {
  userId?: string;
  /** Fil ouvert depuis l'historique ; `null` = nouveau chat. */
  thread: SupportThread | null;
  /** Remonte le fil (créé ou mis à jour) à la liste. */
  onThreadUpdated?: (thread: SupportThread) => void;
}

/**
 * Conversation support côté client : messages, envoi, temps réel.
 *
 * Le premier message d'un nouveau chat crée le fil (`POST /support/threads`) ;
 * les suivants passent par `POST /support/threads/:id/messages`.
 *
 * Envoi INSTANTANÉ (architecture/chat-envoi-instantane.md) : la bulle est
 * affichée au tap, l'appel réseau part ensuite, un message à la fois.
 */
export const useSupportConversation = ({
  userId,
  thread,
  onThreadUpdated,
}: Options) => {
  useLanguage();
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [loading, setLoading] = useState(false);
  /** Échec du chargement. Un envoi raté se lit sur sa bulle (`status`). */
  const [error, setError] = useState<string | null>(null);
  /** L'assistant du support rédige sa réponse (socket `support.typing`). */
  const [typing, setTyping] = useState(false);
  /** Id du fil courant : posé par la création quand on part d'un nouveau chat. */
  const threadIdRef = useRef<string | null>(thread?.id ?? null);
  /** Objet et boutique du fil à créer, choisis avant le premier message. */
  const openingRef = useRef<{ topic: SupportTopic | null; fastFoodId: string | null }>({
    topic: null,
    fastFoodId: null,
  });
  /** File d'envoi : les messages arrivent au serveur dans l'ordre où ils sont écrits. */
  const queueRef = useRef<Promise<void>>(Promise.resolve());
  const pendingRef = useRef(new Set<string>());
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    threadIdRef.current = thread?.id ?? null;
    setMessages([]);
    setError(null);
    setTyping(false);

    if (!thread) return;
    let cancelled = false;
    setLoading(true);
    supportService
      .getMessages(thread.id)
      .then((list) => {
        if (!cancelled) setMessages(list);
      })
      .catch((e) => {
        console.error("useSupportConversation:", e?.message || e);
        if (!cancelled) setError(t("Impossible de charger les messages"));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    // L'ouverture du fil vaut lecture.
    supportService.markRead(thread.id).catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [thread]);

  // Chat ouvert : aucune notification (ni bandeau ni son) tant qu'on est dedans.
  useEffect(() => {
    setOpenSupportThread(thread?.id ?? "new");
    return () => setOpenSupportThread(null);
  }, [thread]);

  // Temps réel : n'accepte que les messages du fil affiché.
  useEffect(() => {
    const socket = socketService.getSocket();
    const onMessage = (data: { threadId?: string; message?: SupportMessage }) => {
      const message = data?.message;
      if (!message || data.threadId !== threadIdRef.current) return;
      if (message.author === "support") {
        playChatSound();
        setTyping(false);
      }
      setMessages((prev) => receiveMessage(prev, message, message.author === "user"));
    };
    const onTyping = (data: { threadId?: string; typing?: boolean }) => {
      if (data?.threadId !== threadIdRef.current) return;
      setTyping(!!data.typing);
    };
    socket.on("support.message", onMessage);
    socket.on("support.typing", onTyping);
    return () => {
      socket.off("support.message", onMessage);
      socket.off("support.typing", onTyping);
    };
  }, []);

  /** Appel réseau d'un message déjà affiché. Ne lève jamais. */
  const deliver = useCallback(
    async (localId: string, text: string) => {
      if (!userId) return;
      try {
        const current = threadIdRef.current;
        const res = current
          ? await supportService.sendMessage(current, { userId, text })
          : await supportService.createThread({
              userId,
              topic: openingRef.current.topic as SupportTopic,
              text,
              fastFoodId: openingRef.current.fastFoodId,
            });

        threadIdRef.current = res.thread.id;
        setMessages((prev) => confirmMessage(prev, localId, res.message));
        onThreadUpdated?.(res.thread);
      } catch (e: any) {
        console.error("useSupportConversation send:", e?.message || e);
        setMessages((prev) => failMessage(prev, localId));
        // Écran déjà quitté : la bulle « Non envoyé » ne se voit plus.
        if (!mountedRef.current) showToast(t("Message non envoyé, réessayez"), "error");
      } finally {
        pendingRef.current.delete(localId);
      }
    },
    [userId, onThreadUpdated],
  );

  const enqueue = useCallback(
    (localId: string, text: string) => {
      pendingRef.current.add(localId);
      queueRef.current = queueRef.current.then(() => deliver(localId, text));
    },
    [deliver],
  );

  /**
   * Affiche le message tout de suite, puis l'envoie. `topic` et `fastFoodId` ne
   * servent qu'à la création du fil.
   * @returns false si rien n'a pu partir (texte vide, compte absent).
   */
  const send = useCallback(
    (text: string, topic: SupportTopic | null, fastFoodId?: string | null): boolean => {
      const body = text.trim();
      if (!body || !userId) return false;
      openingRef.current = { topic, fastFoodId: fastFoodId ?? null };

      const localId = newLocalId();
      setMessages((prev) => [
        ...prev,
        {
          id: localId,
          localId,
          author: "user",
          text: body,
          createdAt: new Date().toISOString(),
          status: "sending",
        },
      ]);
      enqueue(localId, body);
      return true;
    },
    [userId, enqueue],
  );

  /** Tap sur une bulle « Non envoyé ». */
  const retry = useCallback(
    (message: SupportMessage) => {
      const { localId } = message;
      if (!userId || !localId || message.status !== "failed") return;
      // Second tap avant le rendu : l'envoi est déjà reparti.
      if (pendingRef.current.has(localId)) return;
      setMessages((prev) => resendMessage(prev, localId));
      enqueue(localId, message.text);
    },
    [userId, enqueue],
  );

  return { messages, loading, error, typing, send, retry };
};

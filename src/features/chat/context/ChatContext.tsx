import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AppState } from "react-native";
import { useAuth } from "@/src/features/auth/context/AuthContext";
import { useOnlineAccount } from "@/src/hooks/useOnlineAccount";
import { useResetOnUserChange } from "@/src/hooks/useResetOnUserChange";
import { socketService } from "@/src/services/socket";
import { onSocketProven } from "@/src/services/socketProof";
import { chatService } from "../services/chatService";
import { clearConversations, receiveChatMessage } from "../services/conversationStore";
import { chatKey, isChatOpen } from "../services/openChat";
import { isUnreadShown, onUnreadShown } from "../services/unreadWatch";
import type { ChatMessageEvent, ChatPair } from "../types/chat.types";

interface ChatContextValue {
  /** Messages non lus d'une conversation (pastille des cartes et de l'onglet Contact). */
  unreadOf: (pair: Partial<ChatPair>) => number;
  /** La conversation vient d'etre ouverte. */
  markSeen: (pair: ChatPair) => void;
}

/** Allers-retours rapides entre les pages : une seule lecture. */
const REFRESH_GAP_MS = 3_000;

const ChatContext = createContext<ChatContextValue | undefined>(undefined);

/**
 * Chat livreur <-> client : compteurs de non-lus, et point d'entree UNIQUE du
 * socket `chatMessage` (le message part aussi vers sa conversation, cf.
 * `conversationStore.ts`). Le meme compte peut etre livreur d'un cote et client
 * de l'autre : la cle est le couple, jamais le role.
 */
export const ChatProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { userData } = useAuth();
  const userId = userData?.uid;
  const onlineId = useOnlineAccount();
  const [unread, setUnread] = useState<Record<string, number>>({});
  const refreshedAt = useRef(0);

  useResetOnUserChange(userId, () => {
    refreshedAt.current = 0;
    setUnread({});
    clearConversations();
  });

  /** Rien ne part tant qu'aucun ecran de commandes n'est devant (`unreadWatch.ts`). */
  const refresh = useCallback(async () => {
    if (!onlineId || !isUnreadShown()) return;
    if (Date.now() - refreshedAt.current < REFRESH_GAP_MS) return;
    const startedAt = Date.now();
    refreshedAt.current = startedAt;
    try {
      const list = await chatService.getUnread();
      // Compte change entre-temps, ou lecture plus recente partie : reponse perimee.
      if (refreshedAt.current !== startedAt) return;
      setUnread(
        Object.fromEntries(
          list.map((c) => [chatKey(c) ?? "", isChatOpen(c) ? 0 : c.unread]),
        ),
      );
    } catch (e: any) {
      // Pastille seulement : elle se remettra a jour au prochain message.
      console.warn("[chat] non-lus indisponibles", e?.message || e);
    }
  }, [onlineId]);

  useEffect(() => {
    refresh();
    const app = AppState.addEventListener("change", (state) => {
      if (state === "active") refresh();
    });
    const stopShown = onUnreadShown(refresh);
    // Le socket ne rejoue pas les messages manques : une lecture partie avant la
    // reconnexion a pu en rater, on relit toujours.
    const stopProven = onSocketProven(() => {
      refreshedAt.current = 0;
      refresh();
    });
    return () => {
      app.remove();
      stopShown();
      stopProven();
    };
  }, [refresh]);

  useEffect(() => {
    const socket = socketService.getSocket();
    const onMessage = (payload: { data?: ChatMessageEvent }) => {
      const event = payload?.data;
      const key = event ? chatKey(event) : null;
      if (!event?.message || !key) return;
      receiveChatMessage(event);
      const seen = isChatOpen(event) && AppState.currentState === "active";
      setUnread((prev) => ({ ...prev, [key]: seen ? 0 : event.unread }));
    };
    socket.on("chatMessage", onMessage);
    return () => {
      socket.off("chatMessage", onMessage);
    };
  }, []);

  const markSeen = useCallback((pair: ChatPair) => {
    const key = chatKey(pair);
    if (key) setUnread((prev) => (prev[key] ? { ...prev, [key]: 0 } : prev));
  }, []);

  const value = useMemo<ChatContextValue>(
    () => ({ unreadOf: (pair) => unread[chatKey(pair) ?? ""] ?? 0, markSeen }),
    [unread, markSeen],
  );

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
};

export function useChatUnread(): ChatContextValue {
  const context = useContext(ChatContext);
  if (!context) throw new Error("useChatUnread doit etre utilise dans ChatProvider");
  return context;
}

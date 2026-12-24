"use no memo"; // langue a chaud : le React Compiler figerait les textes t() (cf. architecture/i18n.md)
import { socketService } from "@/src/services/socket";
import { useCallback, useEffect, useRef, useState } from "react";
import { merchantSupportService } from "../services/merchantSupportService";
import type {
  MerchantSupportMessage,
  MerchantSupportThread,
} from "../types/merchantSupport.types";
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

interface Options {
  /** Compte marchand connecté ; sans lui aucune réponse n'est possible. */
  userId?: string;
  thread: MerchantSupportThread;
  /** Remonte le fil mis à jour à la liste. */
  onThreadUpdated?: (thread: MerchantSupportThread) => void;
}

/**
 * Conversation vue par la boutique : messages, réponse, temps réel.
 * La boutique ne crée jamais de fil — elle répond seulement.
 *
 * Envoi INSTANTANÉ (architecture/chat-envoi-instantane.md) : la bulle est
 * affichée au tap, l'appel réseau part ensuite, un message à la fois.
 */
export const useMerchantSupportConversation = ({
  userId,
  thread,
  onThreadUpdated,
}: Options) => {
  useLanguage();
  const [messages, setMessages] = useState<MerchantSupportMessage[]>([]);
  const [loading, setLoading] = useState(false);
  /** Échec du chargement. Une réponse non partie se lit sur sa bulle (`status`). */
  const [error, setError] = useState<string | null>(null);
  /** File d'envoi : les réponses arrivent au serveur dans l'ordre où elles sont écrites. */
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
    let cancelled = false;
    setMessages([]);
    setError(null);
    setLoading(true);

    merchantSupportService
      .getMessages(thread.id)
      .then((list) => {
        if (!cancelled) setMessages(list);
      })
      .catch((e) => {
        console.error("useMerchantSupportConversation:", e?.message || e);
        if (!cancelled) setError(t("Impossible de charger les messages"));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    // L'ouverture du fil vaut lecture côté boutique.
    merchantSupportService.markRead(thread.id).catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [thread]);

  // Temps réel : n'accepte que les messages du fil affiché.
  useEffect(() => {
    const socket = socketService.getSocket();
    const onMessage = (data: {
      threadId?: string;
      message?: MerchantSupportMessage;
    }) => {
      const message = data?.message;
      if (!message || data.threadId !== thread.id) return;
      if (message.author === "user") playChatSound();
      setMessages((prev) => receiveMessage(prev, message, message.author === "support"));
    };
    socket.on("support.message", onMessage);
    return () => {
      socket.off("support.message", onMessage);
    };
  }, [thread.id]);

  /** Appel réseau d'une réponse déjà affichée. Ne lève jamais. */
  const deliver = useCallback(
    async (localId: string, text: string) => {
      if (!userId) return;
      try {
        const res = await merchantSupportService.reply(thread.id, { userId, text });
        setMessages((prev) => confirmMessage(prev, localId, res.message));
        onThreadUpdated?.(res.thread);
      } catch (e: any) {
        console.error("useMerchantSupportConversation send:", e?.message || e);
        setMessages((prev) => failMessage(prev, localId));
        // Écran déjà quitté : la bulle « Non envoyé » ne se voit plus.
        if (!mountedRef.current) showToast(t("Message non envoyé, réessayez"), "error");
      } finally {
        pendingRef.current.delete(localId);
      }
    },
    [userId, thread.id, onThreadUpdated],
  );

  const enqueue = useCallback(
    (localId: string, text: string) => {
      pendingRef.current.add(localId);
      queueRef.current = queueRef.current.then(() => deliver(localId, text));
    },
    [deliver],
  );

  /**
   * Affiche la réponse tout de suite, puis l'envoie.
   * @returns false si rien n'a pu partir (texte vide, compte absent).
   */
  const send = useCallback(
    (text: string): boolean => {
      const body = text.trim();
      if (!body || !userId) return false;

      const localId = newLocalId();
      setMessages((prev) => [
        ...prev,
        {
          id: localId,
          localId,
          author: "support",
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
    (message: MerchantSupportMessage) => {
      const { localId } = message;
      if (!userId || !localId || message.status !== "failed") return;
      // Second tap avant le rendu : l'envoi est déjà reparti.
      if (pendingRef.current.has(localId)) return;
      setMessages((prev) => resendMessage(prev, localId));
      enqueue(localId, message.text);
    },
    [userId, enqueue],
  );

  return { messages, loading, error, send, retry };
};

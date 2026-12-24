import { Config } from "@/src/api/config";
import axios from "axios";
import type { ChatMessage, ChatPage, ChatPayload, ChatUnread } from "../types/chat.types";

const BASE = () => `${Config.apiUrl}/chat`;

/**
 * API du chat livreur <-> client (backend `architecture/chat-livreur-client.md`).
 *
 * On entre toujours par une commande : c'est elle qui dit qui parle a qui. Le
 * jeton Firebase (pose par `setupHttp.ts`) identifie l'auteur.
 */
export const chatService = {
  /** Messages non lus du compte ; seules les conversations qui en ont. */
  async getUnread(): Promise<ChatUnread[]> {
    const res = await axios.get(BASE());
    return res.data?.data || [];
  },

  /** 40 messages ; `before` = date du plus ancien deja affiche. */
  async getPage(orderId: string, before?: string, signal?: AbortSignal): Promise<ChatPage> {
    const res = await axios.get(`${BASE()}/${encodeURIComponent(orderId)}/messages`, {
      params: before ? { before } : undefined,
      signal,
    });
    return res.data?.data;
  },

  /** Rejouable : le meme `localId` rend le message deja enregistre, sans double. */
  async send(orderId: string, payload: ChatPayload, signal?: AbortSignal): Promise<ChatMessage> {
    const res = await axios.post(`${BASE()}/${encodeURIComponent(orderId)}/messages`, payload, {
      signal,
    });
    return res.data?.data;
  },

  async markRead(orderId: string): Promise<void> {
    await axios.post(`${BASE()}/${encodeURIComponent(orderId)}/read`);
  },
};

/** Code de refus du serveur (`chat_closed`, `not_participant`...), sinon "". */
export const chatErrorCode = (error: any): string => {
  const code = error?.response?.data?.code;
  return typeof code === "string" ? code : "";
};

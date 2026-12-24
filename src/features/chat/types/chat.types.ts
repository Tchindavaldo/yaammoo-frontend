import type { ChatItem } from "@/src/services/chat/outgoingMessages";

/** Les deux personnes d'une conversation. */
export type ChatSide = "driver" | "client";

export interface ChatMessage extends ChatItem {
  /** Commande depuis laquelle le message a ete ecrit. */
  orderId: string;
  author: ChatSide;
  kind: "text" | "voice";
  /** Note vocale : adresse publique du fichier ; `null` tant qu'il n'est pas envoye. */
  audioUrl: string | null;
  durationMs: number | null;
}

/** L'autre personne. */
export interface ChatPeer {
  role: ChatSide;
  /** Peut etre vide (compte sans nom). */
  name: string;
  /** `false` : aucune app ne peut le prevenir (livreur qui travaille par WhatsApp). */
  reachable: boolean;
}

/** Une conversation = un couple livreur / client, toutes commandes confondues. */
export interface ChatPair {
  driverId: string;
  clientId: string;
}

export interface ChatPage extends ChatPair {
  /** Cote du compte connecte. */
  side: ChatSide;
  /** `false` apres la livraison : on lit encore, on n'ecrit plus. */
  canWrite: boolean;
  peer: ChatPeer;
  /** Du plus recent au plus ancien. */
  messages: ChatMessage[];
  hasMore: boolean;
}

export interface ChatUnread extends ChatPair {
  unread: number;
}

/** Socket `chatMessage` : le message, et les non-lus de celui qui le recoit. */
export interface ChatMessageEvent extends ChatUnread {
  message: ChatMessage;
}

/** Corps de l'envoi : un texte OU une note vocale deja deposee. */
export type ChatPayload =
  | { localId: string; text: string }
  | { localId: string; audioUrl: string; durationMs: number };

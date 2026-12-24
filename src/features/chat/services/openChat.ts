import type { ChatPair } from "../types/chat.types";

/**
 * Conversation livreur <-> client affichee a l'ecran. Lue par le gestionnaire de
 * notifications (dans le chat, ni bandeau ni son : le message s'y voit deja) et
 * par le compteur de non-lus. Simple indicateur lu de facon synchrone, comme
 * `support/services/openSupportThread.ts` : ni etat React ni contexte.
 */
let openKey: string | null = null;

/** Cle d'une conversation : le couple, pas la commande. */
export const chatKey = (pair: Partial<ChatPair>): string | null =>
  pair.driverId && pair.clientId ? `${pair.driverId}:${pair.clientId}` : null;

export const setOpenChat = (key: string | null): void => {
  openKey = key;
};

/** Ne retire que SA conversation : une autre a pu s'ouvrir par-dessus. */
export const clearOpenChat = (key: string | null): void => {
  if (openKey === key) openKey = null;
};

export const isChatOpen = (pair: Partial<ChatPair>): boolean => {
  const key = chatKey(pair);
  return key !== null && key === openKey;
};

/**
 * Fil support actuellement affiche a l'ecran (chat ouvert). Lu par le gestionnaire de
 * notifications : dans le chat, aucune notification (la reponse s'y voit deja), ni bandeau
 * ni son. Pose / retire par `useSupportConversation` ; ni etat React ni contexte : simple
 * indicateur de lecture synchrone pour un callback natif.
 */
let openThreadId: string | null = null;

export const setOpenSupportThread = (id: string | null): void => {
  openThreadId = id;
};

/** Un chat support est-il ouvert ? (un seul a la fois) */
export const isSupportChatOpen = (): boolean => openThreadId !== null;

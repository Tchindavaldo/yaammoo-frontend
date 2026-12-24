import { openPage } from "@/src/services/openPage";

/** Page d'appel a l'ecran : l'ouvrir une seconde fois par-dessus elle-meme ne sert a rien. */
let shown: string | null = null;

/** La page prend l'ecran ; rend la fonction a appeler quand elle le quitte. */
export function showingCallPage(orderId: string): () => void {
  shown = orderId;
  return () => {
    if (shown === orderId) shown = null;
  };
}

/** Ouvre la page d'appel d'une commande depuis l'exterieur de l'app (lien, notification). */
export function openCallPage(orderId: string): void {
  if (shown !== orderId) openPage({ pathname: "/call/[orderId]", params: { orderId } });
}

/**
 * Commande d'un lien d'appel recu sur WhatsApp, `…/shop/<boutique>?call=<commande>`,
 * sinon `null`. L'adresse est celle d'une boutique : elle est deja associee a l'app.
 */
export const callOrderIdFromPath = (path: string): string | null =>
  /(?:^|\/)shop\/[^?#]+\?(?:[^#]*&)?call=([A-Za-z0-9_-]{6,})/.exec(path)?.[1] ?? null;

/** Donnees d'une push « Appel manque » (posees par le backend). */
interface MissedCallPush {
  type: "missed_call";
  orderId: string;
  userId?: string;
}

export const isMissedCallPush = (data: any): data is MissedCallPush =>
  data?.type === "missed_call" && !!data.orderId;

/** Au lancement, le meme tap arrive deux fois (ecouteur, puis derniere reponse). */
let handledTap: string | null = null;

/** « Appel manque » touche : la page d'appel s'ouvre, rappeler est le but du tap. */
export function openCallFromPush(push: MissedCallPush, tapId: string): void {
  if (tapId === handledTap) return;
  handledTap = tapId;
  openCallPage(push.orderId);
}

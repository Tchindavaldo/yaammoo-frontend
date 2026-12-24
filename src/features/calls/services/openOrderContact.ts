/**
 * Fiche d'une commande, onglet « Contact », demandee depuis l'EXTERIEUR : lien WhatsApp du livreur,
 * « Appel manque » touche. `OrderContactLink` (monte avec les onglets) l'ouvre ; app fermee, la
 * demande attend son montage.
 */
let waiting: string | null = null;
let listener: ((orderId: string) => void) | null = null;

export function openOrderContact(orderId: string): void {
  if (listener) listener(orderId);
  else waiting = orderId;
}

/** Rend la fonction a appeler au demontage. */
export function onOrderContact(open: (orderId: string) => void): () => void {
  listener = open;
  if (waiting) open(waiting);
  waiting = null;
  return () => {
    if (listener === open) listener = null;
  };
}

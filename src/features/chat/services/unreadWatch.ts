/**
 * Ecrans qui montrent les messages non lus (cartes de commande, onglet Contact).
 *
 * Les non-lus ne se demandent au serveur que lorsqu'un de ces ecrans est devant.
 * Ailleurs, et a l'ouverture de l'app, la cloche des notifications les signale deja.
 */
let shown = 0;
const listeners = new Set<() => void>();

/** A passer a `useFocusEffect` par chaque ecran de commandes. */
export function showUnread(): () => void {
  shown += 1;
  listeners.forEach((listener) => listener());
  return () => {
    shown -= 1;
  };
}

export const isUnreadShown = (): boolean => shown > 0;

export function onUnreadShown(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

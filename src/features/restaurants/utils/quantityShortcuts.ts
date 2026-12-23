/**
 * Raccourcis de quantité de la liste du home (boutiques relais, décision du
 * 22/12/2026) : une boutique qui a moins de plats que de cartes visibles voit
 * sa rangée complétée par des cartes « x2 », « x3 »… de son PREMIER plat. Un
 * appui ouvre la même bottom sheet que le plat, quantité déjà réglée. Les
 * extras et boissons restent comptés une fois (calcul inchangé du checkout).
 *
 * Fonctions pures, sans état. Le prix total reste calculé par le checkout
 * (prix du plat × quantité) ; la carte n'affiche qu'un prix indicatif.
 */

/** Cartes visibles par rangée : 3 sur téléphone, 4 sur tablette. */
export const shortcutTargetFor = (screenWidth: number): number =>
  screenWidth >= 600 ? 4 : 3;

const SUFFIX = "__x";

/** Id d'une carte raccourci : id du plat + `__x<quantité>`. */
export const shortcutIdOf = (menuId: string, qty: number) => `${menuId}${SUFFIX}${qty}`;

/** `{ menuId, qty }` d'un id de carte ; `qty = 1` pour une carte normale. */
export const parseShortcutId = (id: string): { menuId: string; qty: number } => {
  const m = /^(.*)__x(\d+)$/.exec(String(id));
  if (!m) return { menuId: String(id), qty: 1 };
  const qty = Number(m[2]);
  return Number.isFinite(qty) && qty > 1 ? { menuId: m[1], qty } : { menuId: String(id), qty: 1 };
};

/**
 * Quantités des raccourcis à ajouter à une rangée : de 2 jusqu'à remplir la
 * rangée (`target` cartes). Rien si la boutique remplit déjà la rangée, si
 * elle n'a aucun plat, ou si le stock du premier plat ne suffit pas.
 */
export const shortcutQuantities = (
  menuCount: number,
  firstStock: number | null | undefined,
  target: number,
): number[] => {
  if (menuCount < 1 || menuCount >= target) return [];
  const missing = target - menuCount;
  const out: number[] = [];
  for (let qty = 2; out.length < missing; qty++) {
    // Stock connu et insuffisant : on s'arrête (la commande serait refusée).
    if (typeof firstStock === "number" && firstStock > 0 && firstStock < qty) break;
    out.push(qty);
  }
  return out;
};

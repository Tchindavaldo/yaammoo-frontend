// Numéro de commande (DLA-MA2-0012) et de groupe (DLA-MA2-G007), posés par le backend au
// départ en livraison (migration 107). Affichés seulement en livraison et terminées.
// Utilisé par ClientOrderCard (ligne de liste) et OrderSheetHeader (puces de la fiche).
import { Commande } from "@/src/types";

const SHOWN = ["delivering", "delivered"];

const shown = (o?: Commande | null) => !!o && SHOWN.includes(String(o.status || "").toLowerCase());

/** Numéro d'une commande à afficher, null avant la livraison ou sans numéro. */
export const orderNumberOf = (o?: Commande | null): string | null =>
  shown(o) && o!.orderNumber ? o!.orderNumber : null;

/**
 * Libellé d'une ligne de liste : numéro du groupe pour une ligne groupée, sinon numéro de la
 * commande. null = garder l'affichage actuel (montant).
 */
export const listNumberOf = (order: Commande, group?: Commande[] | null): string | null => {
  if (group && group.length > 1) {
    const g = group.find((o) => shown(o) && o.groupNumber);
    return g?.groupNumber ?? null;
  }
  return orderNumberOf(order);
};

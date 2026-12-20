// Numéro de commande (DLA-MA2-0012) et de groupe (DLA-MA2-G007), posés par le backend au
// départ en livraison (migration 107). Puces des fiches : seulement en livraison et terminées
// (orderNumberOf). Lignes de liste client et marchand : dès que le numéro existe (listNumberOf).
import { Commande } from "@/src/types";

const SHOWN = ["delivering", "delivered"];

const shown = (o?: Commande | null) => !!o && SHOWN.includes(String(o.status || "").toLowerCase());

/** Numéro d'une commande à afficher, null avant la livraison ou sans numéro. */
export const orderNumberOf = (o?: Commande | null): string | null =>
  shown(o) && o!.orderNumber ? o!.orderNumber : null;

/**
 * Libellé d'une ligne de liste (client et marchand, en attente / en cours / terminées) : numéro
 * du groupe pour une ligne groupée, sinon numéro de la commande, dès qu'il existe (sans filtre
 * de statut : le backend ne le pose qu'au départ en livraison, et les données de test en portent
 * aussi en attente). null = garder l'affichage actuel (montant).
 */
export const listNumberOf = (order: Commande, group?: Commande[] | null): string | null => {
  if (group && group.length > 1) return group.find((o) => o.groupNumber)?.groupNumber ?? null;
  return order.orderNumber ?? null;
};

/** Puces des fiches marchand : numéro de la commande dès qu'il existe (terminée en attente de livraison comprise). */
export const merchantChipNumberOf = (o?: Commande | null): string | null => o?.orderNumber ?? null;

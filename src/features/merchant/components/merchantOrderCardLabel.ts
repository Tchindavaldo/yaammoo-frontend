// Libellé à droite du titre d'une carte commande marchand (variante standard) :
// « N cmd livrées à 12h », « 2 plats · livrée à 13h06 »… Extrait de MerchantOrderCard (R26).
import { Commande } from "@/src/types";
import { t } from "@/src/i18n";

/**
 * "N cmd livrées à 12h" / "N cmd livraison express" / "N cmd · pas de livraison".
 * Rendu pour une ligne groupée, et aussi pour une commande seule dès qu'elle porte au moins
 * un extra ou une boisson. `n` = nombre de COMMANDES (pas d'articles) : la taille du groupe,
 * ou 1 pour une commande seule.
 */
export const buildGroupLabel = (order: Commande, n: number): string => {
  const plural = n > 1 ? "s" : "";
  const d = order.delivery as any;
  if (d?.status !== true) return t("{{a}} cmd · pas de livraison", { a: n });
  if (d?.type === "express") return t("{{a}} cmd livraison express", { a: n });
  const time = d?.time || d?.hour;
  return time
    ? t("{{a}} cmd livrée{{b}} à {{c}}", { a: n, b: plural, c: time })
    : t("{{a}} cmd livrée{{b}}", { a: n, b: plural });
};

/** Partie "livraison" seule : "livrée à 13h06", "livraison express" ou "pas de livraison". */
const deliverySuffixOf = (order: Commande): string => {
  const d = order.delivery as any;
  if (d?.status !== true) return t("pas de livraison");
  if (d?.type === "express") return t("livraison express");
  const time = d?.time || d?.hour;
  return time ? t("livrée à {{a}}", { a: time }) : t("livrée");
};

/** " 2 plats · livrée à 13h06" : commande seule, sans extra ni boisson. */
export const dishesLabel = (order: Commande, quantity: number): string =>
  t(" {{a}} plat{{b}} · {{c}}", { a: quantity, b: quantity > 1 ? "s" : "", c: deliverySuffixOf(order) });

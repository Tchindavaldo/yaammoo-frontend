// Libellé à droite du titre d'une carte commande marchand (variante standard) :
// « N cmd livrées à 12h », « 2 plats · livrée à 13h06 »… Extrait de MerchantOrderCard (R26).
// Avec `amount` (numéro de commande affiché à la place du montant), le montant passe dans
// ce libellé, juste après le nombre : « 2 plats · 3500 F · livrée à 13h06 ».
import { Commande } from "@/src/types";
import { t } from "@/src/i18n";

/**
 * "N cmd livrées à 12h" / "N cmd livraison express" / "N cmd · pas de livraison".
 * `n` = nombre de COMMANDES (pas d'articles) : la taille du groupe, ou 1 pour une commande seule.
 */
export const buildGroupLabel = (order: Commande, n: number, amount?: number | null): string => {
  const plural = n > 1 ? "s" : "";
  const d = order.delivery as any;
  const time = d?.time || d?.hour;
  if (amount == null) {
    if (d?.status !== true) return t("{{a}} cmd · pas de livraison", { a: n });
    if (d?.type === "express") return t("{{a}} cmd livraison express", { a: n });
    return time
      ? t("{{a}} cmd livrée{{b}} à {{c}}", { a: n, b: plural, c: time })
      : t("{{a}} cmd livrée{{b}}", { a: n, b: plural });
  }
  if (d?.status !== true) return t("{{a}} cmd · {{m}} F · pas de livraison", { a: n, m: amount });
  if (d?.type === "express") return t("{{a}} cmd · {{m}} F · livraison express", { a: n, m: amount });
  return time
    ? t("{{a}} cmd · {{m}} F · livrée{{b}} à {{c}}", { a: n, m: amount, b: plural, c: time })
    : t("{{a}} cmd · {{m}} F · livrée{{b}}", { a: n, m: amount, b: plural });
};

/** Partie "livraison" seule : "livrée à 13h06", "livraison express" ou "pas de livraison". */
export const deliverySuffixOf = (order: Commande): string => {
  const d = order.delivery as any;
  if (d?.status !== true) return t("pas de livraison");
  if (d?.type === "express") return t("livraison express");
  const time = d?.time || d?.hour;
  return time ? t("livrée à {{a}}", { a: time }) : t("livrée");
};

/** " 2 plats · livrée à 13h06", ou avec montant " 2 plats · 3500 F · livrée à 13h06". */
export const dishesLabel = (order: Commande, quantity: number, amount?: number | null): string => {
  const b = quantity > 1 ? "s" : "";
  const c = deliverySuffixOf(order);
  return amount == null
    ? t(" {{a}} plat{{b}} · {{c}}", { a: quantity, b, c })
    : t(" {{a}} plat{{b}} · {{m}} F · {{c}}", { a: quantity, b, m: amount, c });
};

import { t } from "@/src/i18n";
/**
 * Libelles et seuils communs aux cartes aerees (4 / 5 / 7). Fonctions pures,
 * reprises telles quelles par la liste native (`NativeHomeList` les envoie
 * deja calcules) : une seule regle d'affichage pour les deux listes.
 */

/** Frais en toutes lettres apres « Livraison » (« gratuite », « 300F »). */
export const feeText = (label: string) => (label === "gratuit" ? t("gratuite") : label);

/** Delai de livraison affiche (maquette) : le meme sur toutes les cartes. */
export const DELIVERY_ETA = "30min";

/** Sous ce stock, urgence : « Plus que N plats » et jauge rouge. */
export const STOCK_LOW = 5;

/** Jauge pleine a partir de ce stock : elle ne se vide qu'en fin de stock. */
export const STOCK_GAUGE_MAX = 20;

export const isStockLow = (stock: number) => stock < STOCK_LOW;

/** Remplissage de la jauge de stock, entre 0 et 1. */
export const stockRatio = (stock: number) =>
  Math.min(Math.max(stock, 0), STOCK_GAUGE_MAX) / STOCK_GAUGE_MAX;

/** Stock en 2 morceaux (valeur mise en avant + unite), meme libelle partout. */
export const stockParts = (stock: number) => {
  if (stock <= 0) return { value: t("Épuisé"), unit: "" };
  const unit = stock > 1 ? t("plats") : t("plat");
  return isStockLow(stock)
    ? { value: t("Plus que {{a}}", { a: stock }), unit }
    : { value: `${stock}`, unit: t("{{a}} dispo", { a: unit }) };
};

/** Au-dela, « Nouveau » ne tient plus sur la ligne de stock (130 px utiles). */
const NEW_STOCK_MAX = 999;

/**
 * Carte 7 (150 px) : un plat sans avis porte « Nouveau » en bas de la photo,
 * apres le stock (« 20 plats dispo · Nouveau »), et l'etoile reste seule a cote
 * du nom, qui n'est plus coupe. Des le premier avis, « Nouveau » disparait.
 * Stock bas ou epuise : l'alerte garde toute la ligne.
 */
export const stockPartsV7 = (stock: number, votes: number) => {
  const parts = stockParts(stock);
  if (votes > 0 || isStockLow(stock) || stock > NEW_STOCK_MAX) return parts;
  return { ...parts, unit: `${parts.unit} · ${t("Nouveau")}` };
};

/** Carte 7 : note a droite de l'etoile, rien (etoile seule) sans avis. */
export const ratingTextV7 = (rating: number, votes: number) => (votes > 0 ? String(rating) : "");

export const stockLabel = (stock: number) => {
  const { value, unit } = stockParts(stock);
  return unit ? `${value} ${unit}` : value;
};

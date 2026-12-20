// Lieu + heure d'une commande, selon le choix du client : « Livrée à Bastos à 13h »,
// « Livraison express à Bastos », « Récupérée sur place à 12:30 ». Util pur partagé (R16) :
// titre des fiches marchand (merchantOrderSheetData) et client (OrderSheetHeader).
import { Commande } from "@/src/types";
import { t as tr } from "@/src/i18n";

export function deliveryHeadline(order: Commande): string {
  const d = order.delivery as any;
  const time = d?.time || d?.hour || '';
  if (d?.status !== true) {
    return time ? tr("Récupérée sur place à {{a}}", { a: time }) : tr("Récupérée sur place");
  }
  const place = d?.zone || d?.location || '';
  if (!place) return time && d?.type !== 'express' ? tr("Livrée à {{a}}", { a: time }) : tr("Livraison express");
  if (d?.type === 'express') return tr("Livraison express à {{a}}", { a: place });
  return time ? tr("Livrée à {{a}} à {{b}}", { a: place, b: time }) : tr("Livrée à {{a}}", { a: place });
}

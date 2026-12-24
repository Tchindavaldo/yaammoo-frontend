// Intercepte les liens entrants. `yaammoo://shop/<id>` (QR boutique) est reecrit
// vers la page de recherche ; l'id est aussi memorise pour le demarrage a froid.
// `…/shop/<id>?call=<commande>` (WhatsApp du livreur) ouvre la page d'appel.
import { callOrderIdFromPath, openCallPage } from "@/src/features/calls/services/callPage";
import { trackQr } from "@/src/features/search/utils/qrLinkTelemetry";
import { setPendingShopLink, shopIdFromPath } from "@/src/features/search/utils/pendingShopLink";

export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }) {
  const callOrderId = callOrderIdFromPath(path);
  if (callOrderId) {
    openCallPage(callOrderId);
    // La page s'ouvre par-dessus le home : l'app demarre normalement, ou reste ou elle est.
    return initial ? "/" : null;
  }
  const id = shopIdFromPath(path);
  trackQr("native-intent", { path, initial, id });
  if (!id) return path;
  setPendingShopLink(id);
  return `/search?shopId=${encodeURIComponent(id)}`;
}

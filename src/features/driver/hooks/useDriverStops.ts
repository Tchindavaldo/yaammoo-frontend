"use no memo"; // langue a chaud : les arrets portent des textes t() (cf. architecture/i18n.md)
import { useEffect, useMemo, useState } from "react";
import { AppState } from "react-native";
import type { DeliveryUser } from "@/src/features/merchant/utils/merchantOrderSheetData";
import {
  orderTrackingService,
  type OrderTracking,
} from "@/src/features/orders/services/orderTrackingService";
import { useLanguage } from "@/src/i18n";
import type { Commande } from "@/src/types";
import { buildStops } from "../utils/driverStops";

/**
 * Arrets de la course affichee. La boutique (nom, adresse, position) et la
 * position du client viennent de `GET /driver/tracking/:orderId`, relu quand le
 * statut change et au retour dans l'app. En echec, la fiche garde ce que dit la
 * commande.
 */
export function useDriverStops(order: Commande, client: DeliveryUser) {
  const [tracking, setTracking] = useState<OrderTracking | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = () =>
      orderTrackingService
        .get(order.id)
        .then((data) => {
          if (!cancelled) setTracking(data ?? null);
        })
        .catch((e) => console.warn("Points de la course indisponibles:", e));
    void load();
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") void load();
    });
    return () => {
      cancelled = true;
      sub.remove();
    };
  }, [order.id, order.status]);

  // Une autre commande du groupe est affichee : l'ancienne reponse ne la concerne pas.
  const own = tracking?.orderId === order.id ? tracking : null;
  const language = useLanguage();
  // `client` est reconstruit a chaque rendu depuis `order` : `order` suffit.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => buildStops(order, client, own), [order, own, language]);
}

import { useLocalSearchParams, useNavigation } from "expo-router";
import React, { useEffect, useState } from "react";
import { useKnownOrder } from "@/src/features/calls/hooks/useKnownOrder";
import { SHEET_AFTER_PAGE_MS } from "@/src/services/openSheets";
import { DriverOrderBottomSheet } from "./DriverOrderBottomSheet";

/**
 * Fiche de la livraison demandee par l'URL (`?orderId=`, `&tab=contact` sur « Contact ») :
 * notification, lien WhatsApp, appel manque. Onglets du mode livreur et « Mes livraisons ».
 */
export function DriverOrderFocus() {
  const navigation = useNavigation();
  const { orderId, tab } = useLocalSearchParams<{ orderId?: string; tab?: string }>();
  const [asked, setAsked] = useState({ id: "", contact: false });
  const { order, asDriver } = useKnownOrder(asked.id);

  useEffect(() => {
    if (!orderId) return;
    // Page en place d'abord : une fiche ouverte pendant un changement de page est refusee par iOS.
    const timer = setTimeout(() => {
      setAsked({ id: orderId, contact: tab === "contact" });
      // Demande effacee : le meme lien, touche plus tard, rouvrira la fiche.
      navigation.setParams({ orderId: undefined, tab: undefined } as never);
    }, SHEET_AFTER_PAGE_MS);
    return () => clearTimeout(timer);
  }, [orderId, tab, navigation]);

  if (!order || !asDriver) return null;
  return (
    <DriverOrderBottomSheet
      key={order.id}
      order={order}
      initialTab={asked.contact ? "contact" : undefined}
      onClose={() => setAsked({ id: "", contact: false })}
    />
  );
}

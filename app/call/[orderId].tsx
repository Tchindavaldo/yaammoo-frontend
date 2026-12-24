import { useLocalSearchParams, useRouter } from "expo-router";
import React from "react";
import { CallPage } from "@/src/features/calls/components/CallPage";
import { ShopPageFrame } from "@/src/features/merchant/components/shop/ShopPageFrame";

/**
 * Page d'appel d'une livraison (page entiere, sans navbar). Ouverte par le lien
 * recu sur WhatsApp ou par une notification « Appel manque ».
 */
export default function CallRoute() {
  const router = useRouter();
  const { orderId } = useLocalSearchParams<{ orderId: string }>();

  // Lien ou notification qui a lance l'app : sans page derriere, on revient au home.
  const close = () => (router.canGoBack() ? router.back() : router.replace("/(tabs)"));

  return (
    <ShopPageFrame>
      {/* Autre commande ouverte par un lien : on repart de zero. */}
      <CallPage key={orderId} orderId={orderId} onClose={close} />
    </ShopPageFrame>
  );
}

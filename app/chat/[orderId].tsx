import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect } from "react";
import { useAuth } from "@/src/features/auth/context/AuthContext";
import { ChatScreen } from "@/src/features/chat/components/ChatScreen";
import { ShopPageFrame } from "@/src/features/merchant/components/shop/ShopPageFrame";
import { t } from "@/src/i18n";
import { showToast } from "@/src/services/globalToast";

/**
 * Discussion livreur <-> client (page entiere, sans navbar). Ouverte depuis
 * l'onglet Contact d'une commande ou depuis une notification de message.
 */
export default function ChatPage() {
  const router = useRouter();
  const { userData, loading } = useAuth();
  const { orderId, driverId, clientId, name } = useLocalSearchParams<{
    orderId: string;
    driverId: string;
    clientId: string;
    name?: string;
  }>();
  const me = userData?.uid;
  // Faux : notification d'un autre compte de ce telephone, ou touchee en invite.
  const mine = !!me && !!orderId && (me === driverId || me === clientId);
  const refused = !mine && (!!me || !loading);

  // Notification qui a lance l'app : sans page derriere, on revient au home.
  const close = () => (router.canGoBack() ? router.back() : router.replace("/(tabs)"));

  useEffect(() => {
    if (!refused) return;
    showToast(t("Cette discussion n'est plus disponible."), "error");
    close();
    // Une seule fois, quand le compte est connu.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refused]);

  return (
    <ShopPageFrame>
      {mine && (
        <ChatScreen
          // Autre conversation ouverte par une notification : on repart de zero.
          key={`${driverId}:${clientId}`}
          orderId={orderId}
          driverId={driverId}
          clientId={clientId}
          name={name}
          onClose={close}
        />
      )}
    </ShopPageFrame>
  );
}

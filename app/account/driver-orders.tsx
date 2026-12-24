import { useKnownOrder } from "@/src/features/calls/hooks/useKnownOrder";
import { showUnread } from "@/src/features/chat/services/unreadWatch";
import { DriverOrderBottomSheet } from "@/src/features/driver/components/DriverOrderBottomSheet";
import { DriverOrdersModal } from "@/src/features/driver/components/DriverOrdersModal";
import { ShopPageFrame } from "@/src/features/merchant/components/shop/ShopPageFrame";
import { SHEET_AFTER_PAGE_MS } from "@/src/services/openSheets";
import { useFocusEffect, useLocalSearchParams, useNavigation, useRouter } from "expo-router";
import React, { useEffect, useState } from "react";

/**
 * Settings → Livraison → « Mes livraisons » (page entiere, sans navbar).
 * `?orderId=` (lien WhatsApp, appel manque) : fiche de cette commande, sur « Contact ».
 */
export default function AccountDriverOrdersScreen() {
  const router = useRouter();
  const navigation = useNavigation();
  useFocusEffect(showUnread);

  const { orderId } = useLocalSearchParams<{ orderId?: string }>();
  const [sheetOrderId, setSheetOrderId] = useState("");
  const { order, asDriver } = useKnownOrder(sheetOrderId);
  useEffect(() => {
    if (!orderId) return;
    // Page en place d'abord : une fiche ouverte pendant un changement de page est refusee par iOS.
    const timer = setTimeout(() => {
      setSheetOrderId(orderId);
      // Demande effacee : le meme lien, touche plus tard, rouvrira la fiche.
      navigation.setParams({ orderId: undefined } as never);
    }, SHEET_AFTER_PAGE_MS);
    return () => clearTimeout(timer);
  }, [orderId, navigation]);

  return (
    <ShopPageFrame>
      <DriverOrdersModal visible onClose={() => router.back()} />
      {order && asDriver ? (
        <DriverOrderBottomSheet
          key={order.id}
          order={order}
          initialTab="contact"
          onClose={() => setSheetOrderId("")}
        />
      ) : null}
    </ShopPageFrame>
  );
}

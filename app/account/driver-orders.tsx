import { showUnread } from "@/src/features/chat/services/unreadWatch";
import { DriverOrderFocus } from "@/src/features/driver/components/DriverOrderFocus";
import { DriverOrdersModal } from "@/src/features/driver/components/DriverOrdersModal";
import { ShopPageFrame } from "@/src/features/merchant/components/shop/ShopPageFrame";
import { useFocusEffect, useRouter } from "expo-router";
import React from "react";

/** Settings → Livraison → « Mes livraisons » (page entiere, sans navbar), hors mode livreur. */
export default function AccountDriverOrdersScreen() {
  const router = useRouter();
  useFocusEffect(showUnread);
  return (
    <ShopPageFrame>
      <DriverOrdersModal visible onClose={() => router.back()} />
      <DriverOrderFocus />
    </ShopPageFrame>
  );
}

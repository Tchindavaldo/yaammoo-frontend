"use no memo"; // langue a chaud : le React Compiler figerait les textes t() (cf. architecture/i18n.md)
import React, { useState } from "react";
import { StyleSheet, View } from "react-native";
import { BlurScope, BlurTarget } from "@/src/components/BlurTarget";
import { TabHeader } from "@/src/components/molecules/TabHeader";
import { GuestGate } from "@/src/features/auth/components/GuestGate";
import { useAuthGate } from "@/src/features/auth/context/AuthGateContext";
import { CartStatusPanel } from "@/src/features/orders/components/CartStatusPanel";
import { showUnread } from "@/src/features/chat/services/unreadWatch";
import { DS } from "@/src/theme/ds";
import { useFocusEffect, useLocalSearchParams, useNavigation } from "expo-router";
import { t, useLanguage } from "@/src/i18n";

const STATUSES = ["pending", "active", "finished", "delivered"] as const;

/**
 * Onglet « Commandes » : état des commandes du client, pour tout utilisateur.
 * La page Boutique (marchand) n'a plus d'onglet : Profil → Boutique → Commandes.
 */
export default function OrdersScreen() {
  useLanguage();
  const { isSignedIn } = useAuthGate();
  const [headerHeight, setHeaderHeight] = useState(70);
  useFocusEffect(showUnread);
  const navigation = useNavigation();
  // Deep-link `?section=` (notifications, home) : statut ouvert au montage. `?orderId=` : fiche de
  // cette commande, `&tab=contact` sur l'onglet Contact (lien WhatsApp, appel manqué).
  const { section, orderId, tab } = useLocalSearchParams<{
    section?: string;
    orderId?: string;
    tab?: string;
  }>();
  const initialStatus = STATUSES.includes(section as any)
    ? (section as (typeof STATUSES)[number])
    : "pending";

  if (!isSignedIn) {
    return (
      <GuestGate
        icon="receipt-outline"
        title={t("Vos commandes")}
        subtitle={t("Connectez-vous pour suivre l'état de vos commandes.")}
      >
        {null}
      </GuestGate>
    );
  }

  return (
    <View style={styles.container}>
      <BlurScope>
        <TabHeader title={t("Commandes")} onHeightChange={setHeaderHeight} />
        {/* Cible du flou du header (Android). */}
        <BlurTarget style={styles.container}>
          {/* key : un nouveau `section` remonte le panel sur ce statut. */}
          <CartStatusPanel
            key={initialStatus}
            topOffset={headerHeight}
            initialStatus={initialStatus}
            focusOrderId={orderId}
            focusTab={tab === "contact" ? "contact" : undefined}
            // Demande effacée : un remontage du panel rouvrirait la fiche, et le même lien, touché
            // plus tard, ne la rouvrirait pas.
            onFocused={() => navigation.setParams({ orderId: undefined, tab: undefined } as never)}
          />
        </BlurTarget>
      </BlurScope>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: DS.bg },
});

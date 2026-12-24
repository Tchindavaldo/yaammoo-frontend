"use no memo"; // langue a chaud : le React Compiler figerait les textes t() (cf. architecture/i18n.md)
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { VoiceCall } from "@/modules/voice-call";
import { HeaderPill } from "@/src/components/molecules/HeaderPill";
import { TabHeader } from "@/src/components/molecules/TabHeader";
import { useAuthGate } from "@/src/features/auth/context/AuthGateContext";
import { orderNumberOf } from "@/src/features/orders/utils/orderNumber";
import { t, useLanguage } from "@/src/i18n";
import { DS } from "@/src/theme/ds";
import type { Commande } from "@/src/types";
import { useDriverName } from "../hooks/useDriverName";
import { useKnownOrder } from "../hooks/useKnownOrder";
import { useOrderCall } from "../hooks/useOrderCall";
import { showingCallPage } from "../services/callPage";
import { canCallAbout, canWriteAbout } from "../utils/orderContact";

interface Props {
  orderId: string;
  onClose: () => void;
}

const clientNameOf = (order: Commande | undefined): string => {
  const { firstName, lastName } = (order as any)?.userData ?? {};
  return `${firstName || ""} ${lastName || ""}`.trim();
};

/**
 * Page d'appel d'une livraison. Rien ne part tout seul : le lien et la
 * notification ouvrent la page, l'appel attend le bouton. Commande pas encore
 * chargee dans l'app : le bouton reste actif, le serveur dit si l'appel est permis.
 */
export const CallPage: React.FC<Props> = ({ orderId, onClose }) => {
  useLanguage();
  const router = useRouter();
  const [headerHeight, setHeaderHeight] = useState(70);
  const { requireAuth } = useAuthGate();
  const { order, asDriver } = useKnownOrder(orderId);
  const driverName = useDriverName(asDriver ? undefined : order);
  const { ongoing, starting, phone, call, callByPhone } = useOrderCall(orderId);

  useFocusEffect(useCallback(() => showingCallPage(orderId), [orderId]));

  const number = orderNumberOf(order);
  const name = asDriver ? clientNameOf(order) : driverName;
  const role = !order
    ? t("Votre livraison")
    : asDriver
      ? t("Votre client")
      : t("Votre livreur");

  const callable = !!VoiceCall && (ongoing || !order || canCallAbout(order));
  const label = phone
    ? t("Appeler par téléphone")
    : ongoing
      ? t("Revenir à l'appel")
      : t("Appeler");

  const hint = (): string => {
    // Telephone sans le module d'appel : l'application installee est trop ancienne.
    if (!VoiceCall) {
      return Platform.OS === "web"
        ? t("Les appels ne sont pas disponibles sur cet appareil.")
        : t("Mettez l'application à jour pour appeler.");
    }
    if (phone) {
      const unreached = !order
        ? t("Injoignable par internet")
        : asDriver
          ? t("Client injoignable par internet")
          : t("Livreur injoignable par internet");
      return `${unreached}. ${t("Appel normal, au tarif de votre opérateur.")}`;
    }
    if (ongoing) return t("Appel en cours");
    return callable ? t("Par internet, sans crédit d'appel") : t("Disponible pendant la livraison");
  };

  const openChat = () => {
    if (!order) return;
    router.push({
      pathname: "/chat/[orderId]",
      params: { orderId, driverId: order.driverId ?? "", clientId: order.userId, name },
    });
  };

  return (
    <View style={styles.root}>
      <View style={[styles.background, { top: headerHeight }]} pointerEvents="none" />
      <TabHeader
        title={t("Appel")}
        subtitle={number ? t("Commande {{number}}", { number }) : undefined}
        right={<HeaderPill label={t("Retour")} icon="arrow-back-outline" onPress={onClose} />}
        onHeightChange={setHeaderHeight}
      />
      <View style={[styles.content, { paddingTop: headerHeight }]}>
        <View style={styles.person}>
          <View style={styles.avatar}>
            <Ionicons name={order ? "person" : "bicycle"} size={44} color={DS.accent} />
          </View>
          <Text style={styles.name} numberOfLines={2}>
            {name || role}
          </Text>
          {!!name && <Text style={styles.role}>{role}</Text>}
        </View>

        <View style={styles.actions}>
          <TouchableOpacity
            style={[styles.call, !callable && styles.callOff]}
            onPress={phone ? callByPhone : () => requireAuth(call)}
            disabled={!callable || starting}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ disabled: !callable, busy: starting }}
          >
            {starting ? (
              <ActivityIndicator color={DS.bg} />
            ) : (
              <Ionicons name="call" size={32} color={DS.bg} />
            )}
          </TouchableOpacity>
          <Text style={styles.label}>{label}</Text>
          <Text style={styles.hint}>{hint()}</Text>

          {order && canWriteAbout(order) && (
            <TouchableOpacity
              style={styles.message}
              onPress={openChat}
              activeOpacity={0.7}
              accessibilityRole="button"
            >
              <Ionicons name="chatbubble-ellipses" size={18} color={DS.accent} />
              <Text style={styles.messageText}>{t("Envoyer un message")}</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  background: { position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: DS.bg },
  content: { flex: 1, paddingHorizontal: 32 },
  person: { flex: 1, alignItems: "center", justifyContent: "center", gap: 6 },
  avatar: {
    width: 104,
    height: 104,
    borderRadius: 52,
    marginBottom: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: DS.accentTint,
  },
  name: { fontSize: 22, fontWeight: "800", color: DS.ink, textAlign: "center" },
  role: { fontSize: 14, color: DS.muted },
  actions: { flex: 1, alignItems: "center" },
  call: {
    width: 76,
    height: 76,
    borderRadius: 38,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: DS.successStrong,
  },
  callOff: { backgroundColor: DS.idle },
  label: { marginTop: 12, fontSize: 16, fontWeight: "700", color: DS.ink },
  hint: { marginTop: 4, fontSize: 13, lineHeight: 19, color: DS.muted, textAlign: "center" },
  message: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 28,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 24,
    backgroundColor: DS.surface,
  },
  messageText: { fontSize: 14, fontWeight: "700", color: DS.ink },
});

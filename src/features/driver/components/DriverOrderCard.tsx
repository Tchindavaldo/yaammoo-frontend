"use no memo"; // langue a chaud : le React Compiler figerait les textes t() (cf. architecture/i18n.md)
import { Commande } from "@/src/types";
import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { DS } from "@/src/theme/ds";
import { t, useLanguage } from "@/src/i18n";
import { useChatUnread } from "../../chat/context/ChatContext";
import { useShopScanOnly } from "../hooks/useShopScanOnly";
import { DriverCardQrScanner } from "./DriverCardQrScanner";
import { DriverOrderBottomSheet } from "./DriverOrderBottomSheet";

/** Hauteur fixe d'une carte livreur (alignée sur la carte marchand). */
export const LIVREUR_CARD_HEIGHT = 94.33;

type DriverStatus = "delivering" | "delivered";

interface DriverOrderCardProps {
  order: Commande;
  /** Toutes les commandes du même client dans le groupe (livraison groupée). */
  allOrders?: Commande[];
  onUpdateStatus: (status: DriverStatus) => Promise<void> | void;
}

/**
 * Carte commande côté LIVREUR.
 *
 * Deux transitions possibles :
 *  - `delivering` (Lancer)  : commande prête → le livreur démarre la course.
 *  - `delivered`  (Terminer): course en cours → le livreur clôt la livraison.
 *    Boutique relais ou WhatsApp (`useShopScanOnly`) : « Scanner » à la place,
 *    qui ouvre le scan du QR du client (seule preuve acceptée par le serveur).
 *
 * Tap sur la carte = détails et onglet « Contact » (`DriverOrderBottomSheet`).
 * Bulle orange à côté du nom : messages du client non lus.
 */
export const DriverOrderCard: React.FC<DriverOrderCardProps> = ({
  order,
  allOrders,
  onUpdateStatus,
}) => {
  useLanguage();
  const [modalVisible, setModalVisible] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [scannerVisible, setScannerVisible] = useState(false);
  const scanOnly = useShopScanOnly((order as any).fastFoodId);
  const unread = useChatUnread().unreadOf({ driverId: order.driverId, clientId: order.userId });

  const handleUpdateStatus = async (status: DriverStatus) => {
    setIsUpdating(true);
    try {
      await onUpdateStatus(status);
    } finally {
      setIsUpdating(false);
    }
  };

  const status = (order.status || "pending").toLowerCase();
  const isDelivering = status === "delivering";
  const isDelivered = status === "delivered";

  const group = allOrders ?? [order];
  const u = (order as any).userData;
  const customerFirstName = u?.firstName || "Client";
  const customerLastName = u?.lastName || "";
  const nameToUse = u
    ? `${customerFirstName} ${customerLastName}`.trim()
    : t("Client Inconnu");
  const initials = (
    u ? `${customerFirstName[0]}${customerLastName ? customerLastName[0] : ""}` : "??"
  ).toUpperCase();

  const deliveryType = (order as any).delivery?.type;
  const isExpress = deliveryType === "express";
  const deliveryColor = isExpress ? DS.accent : "#2563eb";
  const orderCount = group.length;
  const addressStr =
    order.delivery?.location || order.delivery?.address || t("Adresse non spécifiée");

  return (
    <View style={styles.wrapper}>
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={() => setModalVisible(true)}
        style={styles.summaryRow}
      >
        {/* Avatar initiales + badge nb commandes */}
        <View style={styles.avatarContainer}>
          <Text style={styles.avatarInitials}>{initials}</Text>
          <View style={[styles.orderCountBadge, { backgroundColor: deliveryColor }]}>
            <Text style={styles.orderCountText}>{orderCount}</Text>
          </View>
        </View>

        <View style={styles.summaryInfo}>
          <View style={styles.summaryTopRow}>
            <Text style={styles.summaryName} numberOfLines={1}>
              {nameToUse}
            </Text>
            {unread > 0 ? (
              <View style={styles.unreadMark}>
                <Ionicons name="chatbubble-ellipses" size={13} color={DS.accent} />
                <Text style={styles.unreadText}>{unread > 99 ? "99+" : unread}</Text>
              </View>
            ) : null}
          </View>

          <View style={styles.summaryBottomRow}>
            <View style={styles.summaryChipsRow}>
              <View style={[styles.smallChip, { paddingLeft: 0 }]}>
                <Ionicons name="location-outline" size={14} color="#9ca3af" />
                <Text style={styles.chipText} numberOfLines={1}>
                  {addressStr.length > 25 ? addressStr.slice(0, 25) + "…" : addressStr}
                </Text>
              </View>
            </View>

            {isUpdating ? (
              <ActivityIndicator size="small" color={DS.accent} />
            ) : isDelivered ? (
              <View style={styles.deliveredBadge}>
                <Ionicons name="checkmark-done" size={14} color="#16a34a" />
                <Text style={styles.deliveredText}>{t("Livré")}</Text>
              </View>
            ) : isDelivering && scanOnly ? (
              <TouchableOpacity
                style={styles.finishBtn}
                onPress={() => setScannerVisible(true)}
              >
                <Ionicons name="qr-code-outline" size={14} color="white" />
                <Text style={styles.finishBtnText}>{t("Scanner")}</Text>
              </TouchableOpacity>
            ) : isDelivering ? (
              <TouchableOpacity
                style={styles.finishBtn}
                onPress={() => handleUpdateStatus("delivered")}
              >
                <Ionicons name="checkmark-done" size={14} color="white" />
                <Text style={styles.finishBtnText}>{t("Terminer")}</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={styles.launchBtn}
                onPress={() => handleUpdateStatus("delivering")}
              >
                <Ionicons name="bicycle-outline" size={14} color="white" />
                <Text style={styles.launchBtnText}>{t("Lancer")}</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </TouchableOpacity>

      {modalVisible && (
        <DriverOrderBottomSheet
          order={order}
          allOrders={allOrders}
          onClose={() => setModalVisible(false)}
        />
      )}
      {scanOnly && (
        <DriverCardQrScanner
          visible={scannerVisible}
          onClose={() => setScannerVisible(false)}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    backgroundColor: "white",
    borderBottomWidth: 1,
    borderBottomColor: DS.gray100,
    paddingHorizontal: 16,
  },
  summaryRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    paddingLeft: 0,
    backgroundColor: "white",
  },
  avatarContainer: {
    width: 50,
    height: 55,
    borderRadius: 25,
    backgroundColor: "#fee2e2",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 14,
    position: "relative",
  },
  avatarInitials: {
    fontSize: 16,
    fontWeight: "900",
    color: DS.accent,
  },
  orderCountBadge: {
    position: "absolute",
    bottom: -2,
    left: -2,
    width: 20,
    height: 20,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: "white",
    zIndex: 10,
  },
  orderCountText: {
    color: "white",
    fontSize: 9,
    fontWeight: "900",
  },
  summaryInfo: {
    flex: 1,
  },
  summaryTopRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  summaryName: {
    fontSize: 13,
    fontWeight: "bold",
    color: "#111827",
    flex: 1,
  },
  unreadMark: { flexDirection: "row", alignItems: "center", gap: 3 },
  unreadText: { fontSize: 11, fontWeight: "800", color: DS.accent },
  summaryBottomRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  summaryChipsRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 4,
    flex: 1,
  },
  smallChip: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    marginRight: 5,
    marginBottom: 4,
    backgroundColor: "rgba(0,0,0,0.03)",
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.05)",
  },
  chipText: {
    fontSize: 10,
    fontWeight: "bold",
    color: "#9ca3af",
  },
  launchBtn: {
    backgroundColor: "black",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 12,
  },
  launchBtnText: {
    color: "white",
    fontSize: 10,
    fontWeight: "bold",
    marginLeft: 4,
  },
  finishBtn: {
    backgroundColor: "#16a34a",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 12,
  },
  finishBtnText: {
    color: "white",
    fontSize: 10,
    fontWeight: "bold",
    marginLeft: 4,
  },
  deliveredBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 12,
    backgroundColor: "#16a34a15",
  },
  deliveredText: {
    color: "#16a34a",
    fontSize: 10,
    fontWeight: "bold",
    marginLeft: 4,
  },
});

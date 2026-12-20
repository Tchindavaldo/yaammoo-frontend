"use no memo"; // langue a chaud : le React Compiler figerait les textes t() (cf. architecture/i18n.md)
// Livraison sans scan (backend architecture/orders.md, « Livraison sans scan ») : la boutique
// dit avoir remis la commande mais le QR n'a pas pu être scanné. Notification
// `order_receipt_check` (page Notifications) : le client répond Oui / Non ici, jamais sur
// l'écran de la commande (choix du 20/12/2026). POST /order/:orderId/receipt-check
// { received } ; l'état vient de `order.receiptCheck` (socket userOrderUpdated).
import axios from "axios";
import React, { useState } from "react";
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Config } from "@/src/api/config";
import { apiErrorMessage } from "@/src/api/apiError";
import { auth } from "@/src/services/firebase";
import { showToast } from "@/src/services/globalToast";
import { useOrders } from "@/src/features/orders/hooks/useOrders";
import { DS } from "@/src/theme/ds";
import { t, useLanguage } from "@/src/i18n";

type CheckStatus = "claimed" | "asked" | "confirmed" | "denied" | "released";

export function ReceiptCheckAnswer({ orderId }: { orderId: string }) {
  useLanguage();
  const { orders, upsertOrderFromSocket } = useOrders();
  const [busy, setBusy] = useState<boolean | null>(null);
  const order: any = orders.find((o: any) => o?.id === orderId);
  const status: CheckStatus | undefined = order?.receiptCheck?.status;

  const answer = async (received: boolean) => {
    setBusy(received);
    try {
      const idToken = await auth.currentUser?.getIdToken();
      const { data } = await axios.post(
        `${Config.apiUrl}/order/${orderId}/receipt-check`,
        { received },
        { headers: { "ngrok-skip-browser-warning": "true", Authorization: `Bearer ${idToken}` } },
      );
      if (data?.data) upsertOrderFromSocket(data.data);
      showToast(received ? t("Merci, réponse envoyée.") : t("Merci. L'équipe Yaammoo s'en occupe."), "success");
    } catch (e: any) {
      showToast(apiErrorMessage(e) || t("Réponse impossible. Réessayez."), "error");
    } finally {
      setBusy(null);
    }
  };

  if (order?.status === "delivered" || status === "released") {
    return <Text style={styles.state}>{t("Réglé, merci.")}</Text>;
  }
  if (status === "confirmed") return <Text style={styles.state}>{t("Votre réponse : commande reçue.")}</Text>;
  if (status === "denied") return <Text style={styles.state}>{t("Votre réponse : commande pas reçue.")}</Text>;
  // Commande encore inconnue de l'app (liste pas chargée) : les boutons restent, le backend tranche.
  if (order && status !== "asked") return null;

  return (
    <View style={styles.row}>
      <TouchableOpacity style={[styles.btn, styles.yes]} onPress={() => answer(true)} disabled={busy !== null} activeOpacity={0.8}>
        {busy === true ? <ActivityIndicator size="small" color={DS.bg} /> : <Text style={styles.yesText}>{t("Oui, reçue")}</Text>}
      </TouchableOpacity>
      <TouchableOpacity style={[styles.btn, styles.no]} onPress={() => answer(false)} disabled={busy !== null} activeOpacity={0.8}>
        {busy === false ? <ActivityIndicator size="small" color={DS.ink} /> : <Text style={styles.noText}>{t("Non")}</Text>}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 8, marginTop: 8 },
  btn: { flex: 1, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  yes: { backgroundColor: DS.accent },
  no: { borderWidth: 1, borderColor: DS.line, backgroundColor: DS.bg },
  yesText: { fontSize: 14, fontWeight: "700", color: DS.bg },
  noText: { fontSize: 14, fontWeight: "700", color: DS.ink },
  state: { marginTop: 6, fontSize: 13, fontWeight: "600", color: DS.muted },
});

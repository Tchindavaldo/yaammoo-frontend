// Scanner du QR de livraison du client, plein ecran, ouvert depuis l'onglet Livreur de la fiche
// marchand / livreur (DeliveryStateCard). Copie R16 de ShopQrScanner (search). Le QR contient le
// lien WhatsApp « LIVRÉ <orderId> <code> » : le scan ouvre WhatsApp avec ce message prérempli,
// exactement comme l'appareil photo du téléphone. Le serveur valide à la réception (code et
// numéro de l'expéditeur), rien n'est validé dans l'app.
import { Ionicons } from "@expo/vector-icons";
import { CameraView, useCameraPermissions } from "expo-camera";
import React, { useEffect, useRef } from "react";
import { Linking, Modal, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { GlobalToastHost } from "@/src/components/GlobalToastHost";
import { showToast } from "@/src/services/globalToast";
import { DS } from "@/src/theme/ds";
import { t } from "@/src/i18n";

interface Props {
  visible: boolean;
  onClose: () => void;
}

/** Lien WhatsApp de validation (https://wa.me/<numéro>?text=LIVRÉ …), null sinon. */
const deliveryLinkOf = (data: string): string | null => {
  const raw = String(data || "").trim();
  if (!/^https:\/\/wa\.me\/\d+\?text=/i.test(raw)) return null;
  try {
    const text = decodeURIComponent(raw.split("?text=")[1] || "");
    return /^\s*LIVR[ÉE]E?\s+\S+\s+\S+/i.test(text) ? raw : null;
  } catch {
    return null;
  }
};

export const DeliveryQrScanner: React.FC<Props> = ({ visible, onClose }) => {
  const insets = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();
  const handled = useRef(false);

  useEffect(() => {
    if (!visible) return;
    handled.current = false;
    if (permission && !permission.granted && permission.canAskAgain) requestPermission();
  }, [visible, permission, requestPermission]);

  const onBarcode = ({ data }: { data: string }) => {
    if (handled.current) return;
    const link = deliveryLinkOf(data);
    if (!link) {
      showToast(t("Ce n'est pas le QR de livraison du client"), "error");
      return;
    }
    handled.current = true;
    onClose();
    Linking.openURL(link).catch(() => showToast(t("Impossible d'ouvrir WhatsApp"), "error"));
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.screen}>
        {permission?.granted ? (
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
            onBarcodeScanned={onBarcode}
          />
        ) : (
          <View style={styles.denied}>
            <Text style={styles.deniedText}>
              {t("Autorisez la caméra pour scanner le QR code du client.")}
            </Text>
          </View>
        )}
        <View style={styles.frame} pointerEvents="none" />
        <Text style={[styles.hint, { bottom: insets.bottom + 40 }]}>
          {t("Scannez le QR code du client")}
        </Text>
        <TouchableOpacity
          style={[styles.close, { top: insets.top + 12 }]}
          onPress={onClose}
          activeOpacity={0.8}
        >
          <Ionicons name="close" size={22} color={DS.onInk} />
        </TouchableOpacity>
        <GlobalToastHost modal />
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: DS.ink },
  denied: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32 },
  deniedText: { color: DS.onInk, fontSize: 14, textAlign: "center" },
  frame: {
    position: "absolute",
    alignSelf: "center",
    top: "30%",
    width: 240,
    height: 240,
    borderRadius: 24,
    borderWidth: 3,
    borderColor: DS.accent,
  },
  hint: { position: "absolute", alignSelf: "center", color: DS.onInk, fontSize: 14, fontWeight: "600" },
  close: {
    position: "absolute",
    right: 16,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: DS.scrimMid,
    alignItems: "center",
    justifyContent: "center",
  },
});

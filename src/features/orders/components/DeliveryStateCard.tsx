"use no memo"; // langue a chaud : le React Compiler figerait les textes t() (cf. architecture/i18n.md)
// Zone droite de la tab « Livreur » (DriverInfoTab) : QR code de livraison (commande `delivering`)
// ou vélo figé + « Livré » (`delivered`). Côté client (`fetchLink`), le QR contient le lien WhatsApp
// « LIVRÉ <orderId> <code> » du backend : le marchand sans app le scanne avec l'appareil photo.
// Logo de la boutique au centre (logo de l'app sinon).
import React, { useEffect, useState } from "react";
import { ActivityIndicator, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import QRCode from "react-native-qrcode-svg";
import { BikeAnimation } from "@/src/features/merchant/components/BikeAnimation";
import { getDeliveryLink } from "@/src/features/orders/services/deliveryCodeService";
import { DS } from "@/src/theme/ds";
import { t } from "@/src/i18n";
import { styles } from "./DriverInfoTab.styles";
import { DeliveryQrScanner } from "./DeliveryQrScanner";

const APP_LOGO = require("@/assets/images/logo.png");

interface Props {
  isDelivered: boolean;
  orderId: string;
  /** Ancien contenu du QR vue marchand : plus affiché (bouton de scan à la place), gardé pour l'appelant. */
  fallbackValue: string;
  /** true (client) : QR = lien WhatsApp de validation, lu sur le backend. */
  fetchLink: boolean;
  /** Logo de la boutique au centre du QR client (logo de l'app sinon). */
  shopLogo?: string;
}

export function DeliveryStateCard({ isDelivered, orderId, fetchLink, shopLogo }: Props) {
  const [link, setLink] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);

  useEffect(() => {
    if (isDelivered || !fetchLink) return;
    let alive = true;
    getDeliveryLink(orderId)
      .then((r) => {
        if (!alive) return;
        setLink(r.whatsappLink || r.text);
      })
      .catch((e) => {
        console.warn("[DeliveryStateCard] code de livraison :", e?.message);
        if (alive) setFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [orderId, isDelivered, fetchLink]);

  if (isDelivered) {
    return (
      <View style={styles.statePlaceholder}>
        {/* Commande livrée : vélo figé (plus d'animation, il est arrivé). */}
        <BikeAnimation paused />
        <Text style={styles.deliveredText}>{t("Livré")}</Text>
      </View>
    );
  }

  if (!fetchLink) {
    // Marchand / livreur : bouton qui ouvre le scanner du QR client (puis WhatsApp prérempli).
    return (
      <>
        <TouchableOpacity style={styles.statePlaceholder} onPress={() => setScanOpen(true)} activeOpacity={0.8}>
          <Ionicons name="qr-code-outline" size={30} color={DS.accent} />
          <Text style={styles.deliveredText}>{t("Scanner le QR du client")}</Text>
        </TouchableOpacity>
        <DeliveryQrScanner visible={scanOpen} onClose={() => setScanOpen(false)} />
      </>
    );
  }

  return (
    <View style={styles.statePlaceholder}>
      {link ? (
        <>
          {/* Logo au centre : correction d'erreur maximale (H) pour rester lisible. */}
          <QRCode
            value={link}
            size={84}
            ecl="H"
            logo={shopLogo ? { uri: shopLogo } : APP_LOGO}
            logoSize={20}
            logoBackgroundColor={DS.onInk}
            logoMargin={2}
            logoBorderRadius={4}
          />
        </>
      ) : failed ? (
        <Text style={styles.deliveredText}>{t("Code indisponible")}</Text>
      ) : (
        <ActivityIndicator size="small" color={DS.accent} />
      )}
    </View>
  );
}

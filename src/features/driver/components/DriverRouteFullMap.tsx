"use no memo"; // langue a chaud : le React Compiler figerait les textes t() (cf. architecture/i18n.md)
import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import { Modal, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { GlobalToastHost } from "@/src/components/GlobalToastHost";
import type { LatLng } from "@/src/features/orders/services/orderTrackingService";
import { useSheetSafeInsets } from "@/src/hooks/usePageBottomInset";
import { t, useLanguage } from "@/src/i18n";
import { DS } from "@/src/theme/ds";
import type { DriverStop } from "../utils/driverStops";
import { canOpenGoogleMaps, openGoogleMaps } from "../utils/openGoogleMaps";
import DriverRouteMap from "./DriverRouteMap";

type Props = {
  visible: boolean;
  stop: DriverStop;
  me: LatLng | null;
  route: LatLng[] | null;
  /** « 8 min », absent tant que la distance est inconnue. */
  duration: string | null;
  /** « 2,4 km, arrivée à 12:08 ». */
  summary: string | null;
  onClose: () => void;
};

/** Carte de l'itineraire en plein ecran : page entiere, elle peut glisser (R28). */
export function DriverRouteFullMap({ visible, stop, me, route, duration, summary, onClose }: Props) {
  useLanguage();
  const insets = useSheetSafeInsets();
  const [recenter, setRecenter] = useState(0);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.page}>
        <View style={styles.map}>
          <DriverRouteMap
            me={me}
            destination={stop.coords}
            kind={stop.kind}
            route={route}
            interactive
            recenter={recenter}
          />
          <TouchableOpacity
            style={[styles.round, { left: 20, top: insets.top + 12 }]}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={t("Fermer")}
          >
            <Ionicons name="close" size={23} color={DS.ink} />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.round, { right: 20, bottom: 20 }]}
            onPress={() => setRecenter((n) => n + 1)}
            accessibilityRole="button"
            accessibilityLabel={t("Recentrer la carte")}
          >
            <Ionicons name="locate" size={22} color={DS.ink} />
          </TouchableOpacity>
        </View>

        <View style={[styles.footer, { paddingBottom: insets.bottom }]}>
          {duration ? (
            <View style={styles.eta}>
              <Text style={styles.duration}>{duration}</Text>
              <Text style={styles.summary}>{summary}</Text>
            </View>
          ) : null}
          <View style={styles.stop}>
            <View style={styles.stopIcon}>
              <Ionicons
                name={stop.kind === "pickup" ? "storefront-outline" : "home-outline"}
                size={18}
                color={DS.onInk}
              />
            </View>
            <View style={styles.stopTexts}>
              <Text style={styles.stopTitle} numberOfLines={1}>
                {stop.title}
              </Text>
              {stop.detail ? (
                <Text style={styles.stopDetail} numberOfLines={2}>
                  {stop.detail}
                </Text>
              ) : null}
            </View>
          </View>
          <TouchableOpacity
            style={[styles.button, !canOpenGoogleMaps(stop) && styles.buttonOff]}
            disabled={!canOpenGoogleMaps(stop)}
            onPress={() => openGoogleMaps(stop)}
            accessibilityRole="button"
          >
            <Ionicons name="navigate" size={18} color={DS.onInk} />
            <Text style={styles.buttonText}>{t("Ouvrir dans Google Maps")}</Text>
          </TouchableOpacity>
        </View>
      </View>
      <GlobalToastHost modal />
    </Modal>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: DS.bg },
  map: { flex: 1 },
  round: {
    position: "absolute",
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: DS.bg,
    shadowColor: DS.ink,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
    elevation: 4,
  },
  footer: { paddingHorizontal: 20, paddingTop: 18, backgroundColor: DS.bg },
  eta: { flexDirection: "row", alignItems: "baseline", flexWrap: "wrap", columnGap: 8 },
  duration: { fontSize: 26, lineHeight: 34, fontWeight: "800", color: DS.ink },
  summary: { fontSize: 14, fontWeight: "600", color: DS.muted },
  stop: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 10, marginBottom: 16 },
  stopIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: DS.ink,
  },
  stopTexts: { flex: 1 },
  stopTitle: { fontSize: 15, lineHeight: 21, fontWeight: "700", color: DS.ink },
  stopDetail: { fontSize: 13, lineHeight: 18, color: DS.muted },
  button: {
    height: 52,
    borderRadius: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: DS.accent,
  },
  buttonOff: { opacity: 0.4 },
  buttonText: { fontSize: 15, fontWeight: "700", color: DS.onInk },
});

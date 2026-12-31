"use no memo"; // langue a chaud : le React Compiler figerait les textes t() (cf. architecture/i18n.md)
import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useTrackingRoute } from "@/src/features/orders/hooks/useTrackingRoute";
import { estimateArrival, formatClock } from "@/src/features/orders/utils/trackingEta";
import { t, useLanguage } from "@/src/i18n";
import { DS } from "@/src/theme/ds";
import { formatDistanceKm } from "@/src/utils/formatDistance";
import { useMyPosition } from "../hooks/useMyPosition";
import type { DriverStop } from "../utils/driverStops";
import { canOpenGoogleMaps, openGoogleMaps } from "../utils/openGoogleMaps";
import { DriverRouteFullMap } from "./DriverRouteFullMap";
import DriverRouteMap from "./DriverRouteMap";

/** Garde l'heure d'arrivee juste, meme sans nouvelle position. */
const TICK_MS = 15 * 1000;

/**
 * Onglet « Itineraire » : du livreur a l'arret en cours (boutique avant la
 * recuperation, client ensuite). A monter avec une `key` par commande et par
 * arret : le trace de l'arret precedent ne doit pas rester a l'ecran.
 */
export function DriverRouteTab({ stop }: { stop: DriverStop }) {
  useLanguage();
  const { position, blocked, canAskAgain, enable } = useMyPosition();
  const route = useTrackingRoute(position, stop.coords);
  const [full, setFull] = useState(false);

  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(timer);
  }, []);

  // Trace connu : distance et duree par la route ; sinon estimation.
  const eta = route ?? (position && stop.coords ? estimateArrival(position, stop.coords) : null);
  const arrival = eta ? formatClock(new Date(now + eta.minutes * 60 * 1000)) : null;
  const duration = eta ? t("{{a}} min", { a: eta.minutes }) : null;
  const distance = eta ? formatDistanceKm(eta.distanceKm) : null;

  const notice = !stop.coords
    ? stop.kind === "pickup"
      ? t("La position du restaurant n'est pas encore renseignée.")
      : t("La position du client n'est pas encore connue.")
    : null;

  return (
    <View style={styles.container}>
      <View style={styles.mapCard}>
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <DriverRouteMap
            me={position}
            destination={stop.coords}
            kind={stop.kind}
            route={route?.points}
          />
        </View>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={() => setFull(true)}
          accessibilityRole="button"
          accessibilityLabel={t("Agrandir la carte")}
        />
        <View style={styles.expand} pointerEvents="none">
          <Ionicons name="expand" size={19} color={DS.ink} />
        </View>
        {blocked ? (
          <TouchableOpacity style={styles.notice} onPress={enable} accessibilityRole="button">
            <Ionicons name="location" size={15} color={DS.accent} />
            <Text style={styles.noticeAction}>
              {canAskAgain ? t("Autoriser ma position") : t("Ouvrir les réglages")}
            </Text>
          </TouchableOpacity>
        ) : notice ? (
          <View style={styles.notice} pointerEvents="none">
            <Text style={styles.noticeText}>{notice}</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.row}>
        <Tile icon="time-outline" label={t("Arrivée")} value={arrival ?? "—"} hint={duration} />
        <Tile icon="navigate-outline" label={t("Distance")} value={distance ?? "—"} />
      </View>

      <View style={styles.bottom}>
        <View style={styles.bottomTexts}>
          <Text style={styles.target} numberOfLines={1}>
            {t("Vers {{a}}", { a: stop.target })}
          </Text>
          <Text style={styles.targetDetail} numberOfLines={1}>
            {stop.kind === "pickup" ? stop.detail : stop.title}
          </Text>
        </View>
        <TouchableOpacity
          style={[styles.button, !canOpenGoogleMaps(stop) && styles.buttonOff]}
          disabled={!canOpenGoogleMaps(stop)}
          onPress={() => openGoogleMaps(stop)}
          accessibilityRole="button"
        >
          <Ionicons name="navigate" size={17} color={DS.onInk} />
          <Text style={styles.buttonText}>Google Maps</Text>
        </TouchableOpacity>
      </View>

      <DriverRouteFullMap
        visible={full}
        stop={stop}
        me={position}
        route={route?.points ?? null}
        duration={duration}
        summary={
          distance && arrival ? t("{{a}}, arrivée à {{b}}", { a: distance, b: arrival }) : null
        }
        onClose={() => setFull(false)}
      />
    </View>
  );
}

function Tile({
  icon,
  label,
  value,
  hint,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  hint?: string | null;
}) {
  return (
    <View style={styles.tile}>
      <View style={styles.tileIcon}>
        <Ionicons name={icon} size={16} color={DS.accent} />
      </View>
      <View style={styles.tileTexts}>
        <Text style={styles.tileLabel}>{label}</Text>
        <Text style={styles.tileValue} numberOfLines={1}>
          {value}
          {hint ? <Text style={styles.tileHint}>{`  ${hint}`}</Text> : null}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 20, paddingTop: 14, gap: 10 },
  mapCard: { flex: 1, borderRadius: 16, overflow: "hidden", backgroundColor: DS.gray100 },
  expand: {
    position: "absolute",
    top: 10,
    right: 10,
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: DS.bg,
    shadowColor: DS.ink,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.16,
    shadowRadius: 6,
    elevation: 3,
  },
  notice: {
    position: "absolute",
    left: 10,
    bottom: 10,
    maxWidth: "92%",
    minHeight: 34,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
    backgroundColor: DS.bg,
  },
  noticeText: { flexShrink: 1, fontSize: 12, fontWeight: "600", color: DS.text2 },
  noticeAction: { fontSize: 13, fontWeight: "700", color: DS.accentText },
  row: { flexDirection: "row", gap: 10 },
  tile: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 10,
    borderRadius: 16,
    backgroundColor: DS.gray50,
    borderWidth: 1,
    borderColor: DS.gray100,
  },
  tileIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: DS.accentTint,
  },
  tileTexts: { flex: 1 },
  tileLabel: { fontSize: 11, lineHeight: 14, fontWeight: "600", color: DS.muted },
  tileValue: { fontSize: 15, lineHeight: 20, fontWeight: "800", color: DS.ink },
  tileHint: { fontSize: 11, fontWeight: "500", color: DS.muted },
  bottom: { flexDirection: "row", alignItems: "center", gap: 12 },
  bottomTexts: { flex: 1 },
  target: { fontSize: 15, lineHeight: 21, fontWeight: "700", color: DS.ink },
  targetDetail: { fontSize: 12, lineHeight: 17, color: DS.muted },
  button: {
    height: 48,
    paddingHorizontal: 18,
    borderRadius: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: DS.accent,
  },
  buttonOff: { opacity: 0.4 },
  buttonText: { fontSize: 14, fontWeight: "700", color: DS.onInk },
});

"use no memo"; // langue a chaud : le React Compiler figerait les textes t() (cf. architecture/i18n.md)
import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { DS } from "@/src/theme/ds";
import { t, useLanguage } from "@/src/i18n";
import type { DriverStop } from "../utils/driverStops";

type Props = {
  pickup: DriverStop;
  dropoff: DriverStop;
  /** Bouton de l'arret en cours : ouvre l'onglet Itineraire. */
  onRoute: () => void;
};

/** Ou recuperer, ou livrer : les deux arrets de la course, l'arret en cours en orange. */
export function DriverDeliverySteps({ pickup, dropoff, onRoute }: Props) {
  useLanguage();
  return (
    <View style={styles.card}>
      <Step stop={pickup} label={pickup.state === "done" ? t("Récupérée") : t("À récupérer")} onRoute={onRoute} />
      <Step stop={dropoff} label={dropoff.state === "done" ? t("Livrée") : t("À livrer")} onRoute={onRoute} last />
    </View>
  );
}

function Step({
  stop,
  label,
  last = false,
  onRoute,
}: {
  stop: DriverStop;
  label: string;
  last?: boolean;
  onRoute: () => void;
}) {
  const done = stop.state === "done";
  const now = stop.state === "now";
  return (
    <View style={styles.step}>
      <View style={styles.rail}>
        <View style={[styles.dot, now && styles.dotNow, done && styles.dotDone]}>
          <Ionicons
            name={done ? "checkmark" : stop.kind === "pickup" ? "storefront-outline" : "home-outline"}
            size={17}
            color={done || now ? DS.onInk : DS.muted}
          />
        </View>
        {last ? null : <View style={[styles.line, done && styles.lineDone]} />}
      </View>
      <View style={[styles.texts, !last && styles.textsSpaced, done && styles.textsDone]}>
        <Text style={[styles.label, now && styles.labelNow, done && styles.labelDone]}>{label}</Text>
        <Text style={styles.title} numberOfLines={1}>
          {stop.title}
        </Text>
        {stop.detail ? (
          <Text style={styles.detail} numberOfLines={2}>
            {stop.detail}
          </Text>
        ) : null}
      </View>
      {now ? (
        <TouchableOpacity
          style={styles.route}
          onPress={onRoute}
          accessibilityRole="button"
          accessibilityLabel={t("Itinéraire")}
        >
          <Ionicons name="navigate" size={19} color={DS.onInk} />
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 14, borderRadius: 16, borderWidth: 1, borderColor: DS.line },
  step: { flexDirection: "row", gap: 12 },
  rail: { alignItems: "center" },
  dot: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: DS.line,
  },
  dotNow: { backgroundColor: DS.accent },
  dotDone: { backgroundColor: DS.success },
  line: { flex: 1, width: 2, marginVertical: 4, borderRadius: 1, backgroundColor: DS.idle },
  lineDone: { backgroundColor: DS.success },
  texts: { flex: 1 },
  textsSpaced: { paddingBottom: 16 },
  textsDone: { opacity: 0.6 },
  label: { fontSize: 11, lineHeight: 15, fontWeight: "700", color: DS.muted },
  labelNow: { color: DS.accentText },
  labelDone: { color: DS.successInk },
  title: { fontSize: 15, lineHeight: 21, fontWeight: "700", color: DS.ink },
  detail: { fontSize: 13, lineHeight: 18, color: DS.muted },
  route: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: DS.accent,
  },
});

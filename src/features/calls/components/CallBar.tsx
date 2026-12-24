"use no memo"; // langue a chaud : le React Compiler figerait les textes t() (cf. architecture/i18n.md)
import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { VoiceCall } from "@/modules/voice-call";
import { formatDuration } from "@/src/features/chat/utils/chatFormat";
import { t, useLanguage } from "@/src/i18n";
import { DS } from "@/src/theme/ds";
import { useCalls } from "../context/CallContext";

/** Hauteur d'un en-tete de page sous la barre d'etat (`TabHeader` avec son sous-titre). */
const HEADER_HEIGHT = 60;

/**
 * Rappel de l'appel en cours quand son ecran n'est plus devant : on lit une
 * adresse ou une commande sans raccrocher, un tap ramene a l'appel. Pose SOUS
 * l'en-tete des pages : ni le titre ni « Retour » ne sont caches.
 */
export const CallBar: React.FC = () => {
  useLanguage();
  const insets = useSafeAreaInsets();
  const { phase, connectedAt } = useCalls().snapshot;
  const [, tick] = useState(0);
  const talking = phase === "connected" && connectedAt > 0;

  useEffect(() => {
    if (!talking) return;
    const timer = setInterval(() => tick((n) => n + 1), 1_000);
    return () => clearInterval(timer);
  }, [talking]);

  // Un appel qui sonne chez moi a deja son ecran et sa sonnerie.
  if (phase !== "outgoing" && phase !== "connecting" && phase !== "connected") return null;

  return (
    <View style={[styles.place, { top: insets.top + HEADER_HEIGHT }]} pointerEvents="box-none">
      <TouchableOpacity
        style={styles.pill}
        onPress={() => VoiceCall?.showCallScreen().catch(() => {})}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel={t("Revenir à l'appel")}
      >
        <Ionicons name="call" size={14} color={DS.bg} />
        <Text style={styles.text}>{t("Appel en cours")}</Text>
        {talking && <Text style={styles.time}>{formatDuration(Date.now() - connectedAt)}</Text>}
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  place: {
    position: "absolute",
    left: 0,
    right: 0,
    alignItems: "center",
    // Au-dessus des pages, sous le bandeau hors connexion.
    zIndex: 9998,
    elevation: 11,
  },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: DS.successStrong,
  },
  text: { fontSize: 13, fontWeight: "700", color: DS.bg },
  time: { fontSize: 13, fontWeight: "600", color: DS.bg, fontVariant: ["tabular-nums"] },
});

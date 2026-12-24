"use no memo"; // langue a chaud : le React Compiler figerait les textes t() (cf. architecture/i18n.md)
import React, { useEffect, useRef } from "react";
import { Animated, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { t, useLanguage } from "@/src/i18n";
import { Theme } from "@/src/theme";
import { DS } from "@/src/theme/ds";
import type { RecorderPhase } from "../hooks/useChatRecorder";
import { formatDuration } from "../utils/chatFormat";

interface Props {
  phase: Exclude<RecorderPhase, "idle">;
  elapsedMs: number;
  onCancel: () => void;
  onSend: () => void;
}

const labelOf = (phase: Props["phase"]): string => {
  if (phase === "full") return t("Durée maximale atteinte");
  // Un appel a pris le micro : la note attend l'envoi.
  return phase === "held" ? t("Note vocale prête") : t("Enregistrement…");
};

/**
 * Enregistrement en cours : supprimer, duree, envoyer. Posee PAR-DESSUS la
 * saisie, qui reste montee : le clavier ne se ferme pas et rien ne bouge.
 */
export const ChatRecordingBar: React.FC<Props> = ({ phase, elapsedMs, onCancel, onSend }) => {
  useLanguage();
  const pulse = useRef(new Animated.Value(1)).current;
  const recording = phase === "recording";

  useEffect(() => {
    if (!recording) {
      pulse.setValue(phase === "starting" ? 0.35 : 1);
      return;
    }
    const blink = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0.25, duration: 600, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1, duration: 600, useNativeDriver: true }),
      ]),
    );
    blink.start();
    return () => blink.stop();
  }, [recording, phase, pulse]);

  const ready = phase !== "starting";

  return (
    <View style={styles.bar}>
      <TouchableOpacity
        style={styles.trash}
        onPress={onCancel}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={t("Supprimer la note vocale")}
      >
        <Ionicons name="trash-outline" size={20} color={DS.danger} />
      </TouchableOpacity>
      <Animated.View style={[styles.dot, { opacity: pulse }]} />
      <Text style={styles.time}>{formatDuration(elapsedMs)}</Text>
      <Text style={styles.label} numberOfLines={1}>
        {labelOf(phase)}
      </Text>
      <TouchableOpacity
        style={[styles.send, !ready && styles.sendOff]}
        onPress={onSend}
        disabled={!ready}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel={t("Envoyer la note vocale")}
      >
        <Ionicons name="arrow-up" size={18} color={DS.bg} />
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  bar: {
    ...StyleSheet.absoluteFill,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 10,
    backgroundColor: DS.bg,
  },
  trash: {
    width: 40,
    height: 40,
    borderRadius: Theme.borderRadius.round,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: DS.dangerSoft,
  },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: DS.danger },
  time: { fontSize: 15, fontWeight: "700", color: DS.ink, fontVariant: ["tabular-nums"] },
  label: { flex: 1, fontSize: 13, color: DS.muted },
  send: {
    width: 40,
    height: 40,
    borderRadius: Theme.borderRadius.round,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: DS.accent,
  },
  sendOff: { backgroundColor: Theme.colors.gray[400] },
});

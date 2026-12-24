"use no memo"; // langue a chaud : le React Compiler figerait les textes t() (cf. architecture/i18n.md)
import React, { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { t, useLanguage } from "@/src/i18n";
import { messageKey } from "@/src/services/chat/outgoingMessages";
import { Theme } from "@/src/theme";
import { DS } from "@/src/theme/ds";
import type { ChatTrack } from "../hooks/useChatPlayer";
import type { ChatMessage } from "../types/chat.types";
import { formatDuration, waveform } from "../utils/chatFormat";

/** Un fichier deja sur le telephone demarre tout de suite : pas de roue qui clignote. */
const SPINNER_DELAY_MS = 250;

interface Props {
  message: ChatMessage;
  mine: boolean;
  /** Lecture de CETTE note, `null` sinon. */
  track: ChatTrack | null;
  onToggle: () => void;
}

/** Contenu d'une bulle vocale : lecture / pause, barres remplies par la lecture, duree. */
export const VoiceNoteBubble: React.FC<Props> = ({ message, mine, track, onToggle }) => {
  useLanguage();
  const key = messageKey(message);
  const bars = useMemo(() => waveform(key), [key]);
  const loading = track?.phase === "loading";
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    if (!loading) {
      setSlow(false);
      return;
    }
    const timer = setTimeout(() => setSlow(true), SPINNER_DELAY_MS);
    return () => clearTimeout(timer);
  }, [loading]);

  const progress = track?.progress ?? 0;
  const total = message.durationMs ?? 0;
  const active = !!track && track.phase !== "paused";
  const button = mine ? DS.bg : DS.accent;
  const icon = mine ? DS.accent : DS.bg;

  return (
    <View style={styles.row}>
      <TouchableOpacity
        style={[styles.button, { backgroundColor: button }]}
        onPress={onToggle}
        activeOpacity={0.8}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={active ? t("Mettre en pause") : t("Écouter la note vocale")}
      >
        {loading && slow ? (
          <ActivityIndicator size="small" color={icon} />
        ) : (
          <Ionicons
            name={active ? "pause" : "play"}
            size={17}
            color={icon}
            style={active ? undefined : styles.play}
          />
        )}
      </TouchableOpacity>
      <View style={styles.bars}>
        {bars.map((height, i) => {
          const played = progress > 0 && (i + 0.5) / bars.length <= progress;
          return (
            <View
              key={i}
              style={[
                styles.bar,
                { height: 4 + height * 18 },
                mine
                  ? { backgroundColor: DS.bg, opacity: played ? 1 : 0.45 }
                  : { backgroundColor: played ? DS.accent : DS.slate300 },
              ]}
            />
          );
        })}
      </View>
      <Text style={[styles.duration, mine && styles.durationMine]}>
        {formatDuration(track ? total * progress : total)}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 2 },
  button: {
    width: 36,
    height: 36,
    borderRadius: Theme.borderRadius.round,
    alignItems: "center",
    justifyContent: "center",
  },
  // Le triangle parait decale a gauche dans un rond.
  play: { marginLeft: 2 },
  bars: { flexDirection: "row", alignItems: "center", gap: 2, height: 24 },
  bar: { width: 2.5, borderRadius: 2 },
  duration: {
    minWidth: 30,
    fontSize: 11.5,
    fontWeight: "600",
    color: DS.muted,
    fontVariant: ["tabular-nums"],
  },
  durationMine: { color: DS.onAccentMuted },
});

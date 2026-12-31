"use no memo"; // langue a chaud : le React Compiler figerait les textes t() (cf. architecture/i18n.md)
import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useVoiceNotePlayer } from "@/src/services/audio/useVoiceNote";
import { DS } from "@/src/theme/ds";
import { t, useLanguage } from "@/src/i18n";

const BARS = [4, 7, 12, 6, 10, 14, 8, 5, 11, 9, 13, 6, 8, 12, 5, 10, 7, 14, 6, 9, 11, 4, 8, 12, 7, 5, 10, 13, 6, 9];

/** Message vocal du client. Copie dediee (R16) de la fiche marchand. */
export function DriverVoiceNote({ uri }: { uri: string }) {
  useLanguage();
  const voice = useVoiceNotePlayer(uri);
  // En fin de lecture, la barre repart a zero.
  const progress = voice.finished ? 0 : voice.progress;

  const toggle = () => {
    voice.toggle().catch((e: unknown) => console.warn("Lecture du message vocal impossible:", e));
  };

  return (
    <TouchableOpacity
      style={styles.bar}
      activeOpacity={0.7}
      onPress={toggle}
      accessibilityRole="button"
      accessibilityLabel={t("Message vocal")}
    >
      <View style={styles.play}>
        <Ionicons name={voice.playing ? "pause" : "play"} size={15} color={DS.onInk} />
      </View>
      <View style={styles.wave}>
        {BARS.map((height, i) => (
          <View
            key={i}
            style={[
              styles.waveBar,
              { height },
              voice.playing && progress >= (i + 1) / BARS.length && styles.waveBarPlayed,
            ]}
          />
        ))}
      </View>
      <Text style={styles.text}>
        {voice.playing ? `${Math.round(progress * 100)}%` : t("Message vocal")}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 14,
    backgroundColor: DS.gray50,
    borderWidth: 1,
    borderColor: DS.gray100,
  },
  play: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: DS.ink,
  },
  wave: { flex: 1, flexDirection: "row", alignItems: "center", gap: 2, overflow: "hidden" },
  waveBar: { width: 3, borderRadius: 2, backgroundColor: DS.idle },
  waveBarPlayed: { backgroundColor: DS.accent },
  text: { fontSize: 12, fontWeight: "600", color: DS.muted },
});

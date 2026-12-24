"use no memo"; // langue a chaud : le React Compiler figerait les textes t() (cf. architecture/i18n.md)
import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { t, useLanguage } from "@/src/i18n";
import { DS } from "@/src/theme/ds";
import { openFullScreenSettings } from "../hooks/useOrderCall";

/**
 * Android 14+ : ecran d'appel en grand sur telephone verrouille. Aucune popup n'existe pour ce
 * droit, seulement sa page de reglages : d'ou un vrai bouton, qui dit a quoi il sert.
 * Une seule ligne, bouton a droite : plus haute, la carte etait coupee en bas de la fiche.
 */
export function FullScreenCallsCard() {
  useLanguage();
  return (
    <View style={styles.card}>
      <Ionicons name="lock-closed" size={18} color={DS.accent} />
      <View style={styles.texts}>
        <Text style={styles.title}>{t("Appels sur téléphone verrouillé")}</Text>
        <Text style={styles.hint}>{t("L'appel s'affiche en grand.")}</Text>
      </View>
      <TouchableOpacity
        style={styles.button}
        onPress={openFullScreenSettings}
        activeOpacity={0.8}
        hitSlop={8}
        accessibilityRole="button"
      >
        <Text style={styles.buttonText}>{t("Activer")}</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: DS.accentAlpha(0.3),
    backgroundColor: DS.accentSoft,
  },
  texts: { flex: 1 },
  title: { fontSize: 13, fontWeight: "700", color: DS.ink },
  hint: { fontSize: 12, color: DS.muted, marginTop: 2 },
  button: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: DS.accent,
  },
  buttonText: { fontSize: 13, fontWeight: "700", color: DS.bg },
});

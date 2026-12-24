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
 */
export function FullScreenCallsCard() {
  useLanguage();
  return (
    <View style={styles.card}>
      <View style={styles.top}>
        <Ionicons name="lock-closed" size={18} color={DS.accent} />
        <View style={styles.texts}>
          <Text style={styles.title}>{t("Appels sur téléphone verrouillé")}</Text>
          <Text style={styles.hint}>
            {t("Quand on vous appelle, l'écran d'appel s'affiche en grand, avec Répondre et Refuser.")}
          </Text>
        </View>
      </View>
      <TouchableOpacity
        style={styles.button}
        onPress={openFullScreenSettings}
        activeOpacity={0.8}
        accessibilityRole="button"
      >
        <Text style={styles.buttonText}>{t("Activer")}</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 12,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: DS.accentAlpha(0.3),
    backgroundColor: DS.accentSoft,
  },
  top: { flexDirection: "row", gap: 10 },
  texts: { flex: 1 },
  title: { fontSize: 14, fontWeight: "700", color: DS.ink },
  hint: { fontSize: 12, lineHeight: 17, color: DS.muted, marginTop: 2 },
  button: {
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: DS.accent,
  },
  buttonText: { fontSize: 14, fontWeight: "700", color: DS.bg },
});

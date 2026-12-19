"use no memo"; // langue a chaud : le React Compiler figerait les textes t() (cf. architecture/i18n.md)
import { Theme } from "@/src/theme";
import { DS } from "@/src/theme/ds";
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { t, useLanguage } from "@/src/i18n";

/** Bulle « yaammoo écrit… » affichée pendant que l'assistant du support rédige sa réponse. */
export const SupportTypingBubble: React.FC = () => {
  useLanguage();
  return (
    <View style={styles.row}>
      <View style={styles.bubble}>
        <Text style={styles.text}>{t("yaammoo écrit…")}</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    paddingHorizontal: Theme.spacing.md,
    marginBottom: Theme.spacing.sm,
    alignItems: "flex-start",
  },
  bubble: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 18,
    borderBottomLeftRadius: 6,
    backgroundColor: DS.slate100,
  },
  text: { fontSize: 13.5, fontStyle: "italic", color: DS.slate500 },
});

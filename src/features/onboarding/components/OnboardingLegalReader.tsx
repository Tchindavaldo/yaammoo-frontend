"use no memo"; // langue a chaud : le React Compiler figerait les textes t() (cf. architecture/i18n.md)
// Lecture des conditions depuis l'etape « Conditions » de l'onboarding.
// COPIE DEDIEE (R16) de `LegalReadSheet` (menu compte du Profil) : meme page
// plein ecran. Ecarts : le texte est passe en prop (pas de `LegalContext`
// avant connexion), pas de date d'acceptation, bouton « J'ai lu » en bas.
import { GlobalToastHost } from "@/src/components/GlobalToastHost";
import { LegalText } from "@/src/features/legal/components/LegalText";
import { LegalDocument } from "@/src/features/legal/services/legalService";
import { usePageBottomInset } from "@/src/hooks/usePageBottomInset";
import { DS } from "@/src/theme/ds";
import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { dateLocale, t, useLanguage } from "@/src/i18n";

const fmtDate = (iso?: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString(dateLocale(), {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      })
    : "";

type Props = {
  document: LegalDocument | null;
  visible: boolean;
  onClose: () => void;
};

export function OnboardingLegalReader({ document, visible, onClose }: Props) {
  useLanguage();
  const top = useSafeAreaInsets().top;
  const bottom = usePageBottomInset();

  return (
    // Page plein ecran (Modal non transparente) : elle peut glisser (R28).
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={[styles.page, { paddingTop: top + 12, paddingBottom: bottom }]}>
        <View style={styles.header}>
          <Text style={styles.title}>{t("Conditions d'utilisation et confidentialité")}</Text>
          <TouchableOpacity
            onPress={onClose}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={t("Fermer")}
          >
            <Ionicons name="close" size={24} color={DS.ink} />
          </TouchableOpacity>
        </View>
        {document ? (
          <Text style={styles.meta}>
            {t("Version {{v}} du {{d}}", { v: document.version, d: fmtDate(document.publishedAt) })}
          </Text>
        ) : null}
        <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
          {document ? <LegalText content={document.content} /> : null}
        </ScrollView>
        <TouchableOpacity
          style={styles.done}
          onPress={onClose}
          activeOpacity={0.85}
          accessibilityRole="button"
        >
          <Text style={styles.doneText}>{t("J'ai lu")}</Text>
        </TouchableOpacity>
      </View>
      <GlobalToastHost modal />
    </Modal>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: DS.bg, paddingHorizontal: 16 },
  header: { flexDirection: "row", alignItems: "center", gap: 12 },
  title: { flex: 1, fontSize: 20, fontWeight: "700", color: DS.ink },
  meta: { fontSize: 12, color: DS.muted, marginTop: 4 },
  scroll: { flex: 1, marginTop: 12 },
  scrollContent: { paddingBottom: 16 },
  done: {
    height: 52,
    borderRadius: 999,
    backgroundColor: DS.welcomeInk,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
  },
  doneText: { color: DS.onInk, fontSize: 16, fontWeight: "700" },
});

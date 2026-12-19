"use no memo"; // langue a chaud : le React Compiler figerait les textes t() (cf. architecture/i18n.md)
// Etape « Conditions » (la DERNIERE, visiteur non connecte seulement) :
// lecture des conditions d'utilisation et de la politique de confidentialite,
// deux cases, puis « Accepter ». Personne n'est connecte : l'acceptation est
// gardee sur l'appareil (`savePendingAcceptance`) et envoyee au backend par
// `LegalContext` a la premiere connexion. Le texte se charge des la premiere
// etape (`legalDocumentPrefetch`), est retente a chaque etape et au retour du
// reseau ; toujours absent : l'etape se passe et reviendra a la prochaine
// ouverture.
import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { savePendingAcceptance } from "@/src/features/legal/services/pendingAcceptance";
import { showToast } from "@/src/services/globalToast";
import { DS } from "@/src/theme/ds";
import { dateLocale, t, useLanguage } from "@/src/i18n";
import { useLegalDocumentPreview } from "../../hooks/useLegalDocumentPreview";
import { setLocalLegalAcceptance } from "../../services/onboardingStorage";
import { OnboardingHero } from "../OnboardingHero";
import { OnboardingLegalReader } from "../OnboardingLegalReader";
import { OnboardingPrimaryButton, OnboardingStepFrame } from "../OnboardingStepFrame";
import { StepProps } from "./stepProps";

function CheckRow({ checked, label, onPress }: { checked: boolean; label: string; onPress: () => void }) {
  return (
    <TouchableOpacity
      style={styles.checkRow}
      onPress={onPress}
      activeOpacity={0.7}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
    >
      <View style={[styles.box, checked && styles.boxOn]}>
        {checked && <Ionicons name="checkmark" size={14} color={DS.onInk} />}
      </View>
      <Text style={styles.checkLabel}>{label}</Text>
    </TouchableOpacity>
  );
}

const fmtDate = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleDateString(dateLocale(), { day: "2-digit", month: "2-digit", year: "numeric" }) : "";

export function LegalStep({ heroHeight, onNext }: StepProps) {
  useLanguage();
  const { document, failed, load } = useLegalDocumentPreview();
  const [terms, setTerms] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const [reading, setReading] = useState(false);
  const [opening, setOpening] = useState(false);
  const [busy, setBusy] = useState(false);

  // Bouton « oeil » (texte pas encore la) : chargement a la demande, un loader
  // remplace le bouton, puis le texte s'ouvre.
  const show = async () => {
    if (document) {
      setReading(true);
      return;
    }
    setOpening(true);
    const loaded = await load();
    setOpening(false);
    if (loaded) setReading(true);
    else showToast(t("Impossible de charger les conditions. Vérifiez votre connexion."), "error");
  };

  // Les cases ne dependent pas du texte : sans lui (hors connexion),
  // l'acceptation vaut pour la version en vigueur a la connexion (null).
  const accept = async () => {
    setBusy(true);
    const version = document?.version ?? null;
    // Envoyee au backend a la connexion ; gardee aussi sur l'appareil pour ne
    // plus redemander les conditions a ce visiteur aux prochaines ouvertures.
    await Promise.all([
      savePendingAcceptance(version),
      setLocalLegalAcceptance(version),
    ]);
    onNext();
  };

  const loading = opening || (!document && !failed);

  return (
    <OnboardingStepFrame
      hero={
        <OnboardingHero
          height={heroHeight}
          icon="document-text"
          badge="checkmark"
          chips={[
            { icon: "reader-outline", label: t("Conditions d'utilisation"), caption: t("Vos droits et les nôtres") },
            { icon: "lock-closed", label: t("Confidentialité"), caption: t("Vos données") },
          ]}
        />
      }
      kicker={t("Bienvenue sur Yaammoo")}
      title={t("Avant de commencer")}
      body={t("Lisez et acceptez nos conditions d'utilisation et notre politique de confidentialité pour utiliser Yaammoo.")}
      footer={
        <OnboardingPrimaryButton
          label={t("Accepter et continuer")}
          onPress={accept}
          disabled={!(terms && privacy)}
          busy={busy}
        />
      }
    >
      <TouchableOpacity
        style={styles.docCard}
        onPress={show}
        disabled={loading}
        activeOpacity={0.8}
        accessibilityRole="button"
      >
        <View style={styles.docIcon}>
          <Ionicons name="document-text-outline" size={18} color={DS.accent} />
        </View>
        <View style={styles.docText}>
          <Text style={styles.docTitle} numberOfLines={2}>
            {t("Conditions d'utilisation et confidentialité")}
          </Text>
          <Text style={styles.docMeta} numberOfLines={2}>
            {document
              ? t("Version {{v}} du {{d}}", { v: document.version, d: fmtDate(document.publishedAt) })
              : loading
                ? t("Chargement…")
                : t("Touchez l'œil pour afficher le texte.")}
          </Text>
        </View>
        {document ? (
          <View style={styles.readPill}>
            <Text style={styles.readPillText}>{t("Lire")}</Text>
          </View>
        ) : loading ? (
          <View style={styles.eye}>
            <ActivityIndicator size="small" color={DS.onInk} />
          </View>
        ) : (
          <View style={styles.eye} accessibilityLabel={t("Afficher les conditions")}>
            <Ionicons name="eye-outline" size={17} color={DS.onInk} />
          </View>
        )}
      </TouchableOpacity>

      <View style={styles.checks}>
        <CheckRow checked={terms} onPress={() => setTerms((v) => !v)} label={t("J'accepte les conditions générales d'utilisation")} />
        <CheckRow checked={privacy} onPress={() => setPrivacy((v) => !v)} label={t("J'ai lu la politique de confidentialité")} />
      </View>

      <OnboardingLegalReader document={document} visible={reading} onClose={() => setReading(false)} />
    </OnboardingStepFrame>
  );
}

const styles = StyleSheet.create({
  docCard: {
    marginTop: 18,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: DS.welcomeCard,
    borderRadius: 20,
    paddingVertical: 14,
    paddingHorizontal: 14,
  },
  docIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: DS.accentWash,
    alignItems: "center",
    justifyContent: "center",
  },
  docText: { flex: 1 },
  docTitle: {
    fontFamily: "PlusJakartaSans_700Bold",
    fontSize: 14,
    color: DS.welcomeInk,
  },
  docMeta: {
    fontFamily: "PlusJakartaSans_500Medium",
    fontSize: 12,
    color: DS.muted,
    marginTop: 2,
  },
  readPill: {
    backgroundColor: DS.welcomeInk,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  eye: {
    width: 36,
    height: 32,
    borderRadius: 999,
    backgroundColor: DS.welcomeInk,
    alignItems: "center",
    justifyContent: "center",
  },
  readPillText: {
    fontFamily: "PlusJakartaSans_700Bold",
    fontSize: 12.5,
    color: DS.onInk,
  },
  checks: { marginTop: 16, gap: 14, paddingHorizontal: 4 },
  checkRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  box: {
    width: 22,
    height: 22,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: DS.slate300,
    backgroundColor: DS.bg,
    alignItems: "center",
    justifyContent: "center",
  },
  boxOn: { backgroundColor: DS.accent, borderColor: DS.accent },
  checkLabel: {
    flex: 1,
    fontFamily: "PlusJakartaSans_600SemiBold",
    fontSize: 13.5,
    lineHeight: 19,
    color: DS.text2,
  },
});

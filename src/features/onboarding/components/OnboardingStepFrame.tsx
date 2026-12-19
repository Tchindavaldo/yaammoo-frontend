"use no memo"; // langue a chaud : le React Compiler figerait les textes t() (cf. architecture/i18n.md)
// Gabarit commun d'une etape d'onboarding : illustration, surtitre orange,
// grand titre (meme police que le titre de l'accueil), texte, contenu propre a
// l'etape, puis pied fixe (bouton noir de l'accueil + lien secondaire).
// Le corps defile sur les petits ecrans ; le pied reste ancre en bas.
import { Ionicons } from "@expo/vector-icons";
import React from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useFooterBottomInset } from "@/src/hooks/usePageBottomInset";
import { DS } from "@/src/theme/ds";
import { useLanguage } from "@/src/i18n";

type IconName = keyof typeof Ionicons.glyphMap;

type FrameProps = {
  hero: React.ReactNode;
  kicker: string;
  title: string;
  body: string;
  children?: React.ReactNode;
  footer: React.ReactNode;
};

export function OnboardingStepFrame({
  hero,
  kicker,
  title,
  body,
  children,
  footer,
}: FrameProps) {
  useLanguage();
  // Pied fixe : il absorbe la safe-area basse, sans marge en plus (R19).
  const footerInset = useFooterBottomInset();
  return (
    <View style={styles.root}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        {hero}
        <Text style={styles.kicker}>{kicker}</Text>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.body}>{body}</Text>
        {children}
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: footerInset }]}>
        {footer}
      </View>
    </View>
  );
}

/** Ligne d'information : quelle donnee, pourquoi, avec qui. */
export function OnboardingInfoRow({ icon, text }: { icon: IconName; text: string }) {
  return (
    <View style={styles.infoRow}>
      <View style={styles.infoIcon}>
        <Ionicons name={icon} size={16} color={DS.accent} />
      </View>
      <Text style={styles.infoText}>{text}</Text>
    </View>
  );
}

/** Carte qui regroupe les lignes d'information d'une etape. */
export function OnboardingInfoCard({ children }: { children: React.ReactNode }) {
  return <View style={styles.infoCard}>{children}</View>;
}

/** Note discrete sous la carte (choix modifiable plus tard). */
export function OnboardingNote({ text }: { text: string }) {
  return <Text style={styles.note}>{text}</Text>;
}

/** Bouton principal : la pilule noire du bouton de connexion de l'accueil. */
export function OnboardingPrimaryButton({
  label,
  onPress,
  disabled,
  busy,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  busy?: boolean;
}) {
  const inactive = disabled || busy;
  return (
    <TouchableOpacity
      style={[styles.primary, disabled && styles.primaryOff]}
      onPress={onPress}
      disabled={inactive}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactive, busy: !!busy }}
    >
      {busy ? (
        <ActivityIndicator color={DS.onInk} />
      ) : (
        <>
          <Text style={styles.primaryText}>{label}</Text>
          <Ionicons name="arrow-forward" size={18} color={DS.onInk} />
        </>
      )}
    </TouchableOpacity>
  );
}

/** Lien secondaire sous le bouton (« Plus tard »). */
export function OnboardingSecondaryButton({
  label,
  onPress,
  disabled,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <TouchableOpacity
      style={styles.secondary}
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.6}
      accessibilityRole="button"
    >
      <Text style={styles.secondaryText}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    // Bord gauche aligne sur le titre de l'accueil (left: 31).
    paddingHorizontal: 30,
    paddingBottom: 12,
  },
  kicker: {
    fontFamily: "PlusJakartaSans_700Bold",
    fontSize: 12,
    letterSpacing: 1.4,
    textTransform: "uppercase",
    color: DS.accent,
    marginTop: 6,
    marginBottom: 8,
  },
  title: {
    fontFamily: "PlusJakartaSans_800ExtraBold",
    fontSize: 31,
    lineHeight: 37,
    letterSpacing: -0.5,
    color: DS.welcomeInk,
  },
  body: {
    fontFamily: "PlusJakartaSans_500Medium",
    fontSize: 15,
    lineHeight: 22,
    color: DS.slate600,
    marginTop: 10,
  },
  infoCard: {
    marginTop: 18,
    backgroundColor: DS.welcomeCard,
    borderRadius: 20,
    paddingVertical: 6,
    paddingHorizontal: 14,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    paddingVertical: 9,
  },
  infoIcon: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: DS.accentWash,
    alignItems: "center",
    justifyContent: "center",
  },
  infoText: {
    flex: 1,
    fontFamily: "PlusJakartaSans_500Medium",
    fontSize: 13.5,
    lineHeight: 19,
    color: DS.text2,
    paddingTop: 5,
  },
  note: {
    fontFamily: "PlusJakartaSans_500Medium",
    fontSize: 12,
    lineHeight: 17,
    color: DS.muted,
    marginTop: 12,
  },
  footer: {
    paddingHorizontal: 30,
    paddingTop: 12,
  },
  primary: {
    height: 56,
    borderRadius: 999,
    backgroundColor: DS.welcomeInk,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    shadowColor: DS.welcomeInk,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 6,
  },
  primaryOff: { opacity: 0.35 },
  primaryText: {
    fontFamily: "PlusJakartaSans_700Bold",
    fontSize: 16,
    color: DS.onInk,
  },
  secondary: {
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryText: {
    fontFamily: "PlusJakartaSans_600SemiBold",
    fontSize: 14,
    color: DS.slate600,
  },
});

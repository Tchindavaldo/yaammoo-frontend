"use no memo"; // langue a chaud : le React Compiler figerait les textes t() (cf. architecture/i18n.md)
// Parcours des etapes : barre de progression en haut, etape courante, et
// transition entre deux etapes (l'etape sort vers la gauche en fondu, la
// suivante entre par la droite). Le fond reste fixe d'une etape a l'autre.
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Animated, Dimensions, Easing, Platform, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { DS } from "@/src/theme/ds";
import { t, useLanguage } from "@/src/i18n";
import { onSplashHidden } from "@/src/hooks/useHideSplash";
import { prefetchLegalDocument } from "../services/legalDocumentPrefetch";
import { OnboardingStep, OnboardingStepId } from "../services/onboardingSteps";
import { OnboardingBackdrop } from "./OnboardingBackdrop";
import { LegalStep } from "./steps/LegalStep";
import { LocationStep } from "./steps/LocationStep";
import { NotificationsStep } from "./steps/NotificationsStep";
import { StepProps } from "./steps/stepProps";

const { height: SCREEN_H } = Dimensions.get("window");
/** Hauteur de la barre de progression (hors safe-area haute). */
const TOP_BAR_H = 44;
/**
 * Illustration : ~22 % de l'ecran, bornee. Reglee pour que l'etape la plus
 * longue tienne sans defiler sur un iPhone 12-16 (844 pt) ; les plus petits
 * ecrans defilent.
 */
const HERO_H = Math.round(Math.min(230, Math.max(160, SCREEN_H * 0.22)));
/** Decalage horizontal (px) d'une etape qui sort ou qui entre. */
const SHIFT = 28;

const STEPS: Record<OnboardingStepId, React.ComponentType<StepProps>> = {
  legal: LegalStep,
  notifications: NotificationsStep,
  location: LocationStep,
};

/** « Plus tard » sous une popup : Android seulement (voir `StepProps.canSkip`). */
const CAN_SKIP = Platform.OS === "android";

function Progress({ count, index }: { count: number; index: number }) {
  // Une seule etape (autorisation qui revient a l'ouverture) : pas de barre.
  if (count < 2) return null;
  return (
    <View style={styles.progress}>
      <View style={styles.segments}>
        {Array.from({ length: count }, (_, i) => (
          <View key={i} style={[styles.segment, i <= index && styles.segmentOn]} />
        ))}
      </View>
      <Text style={styles.counter}>
        {t("{{a}} sur {{b}}", { a: index + 1, b: count })}
      </Text>
    </View>
  );
}

export function OnboardingFlow({
  steps,
  onDone,
}: {
  steps: OnboardingStep[];
  onDone: () => void;
}) {
  useLanguage();
  const topInset = useSafeAreaInsets().top;
  const [index, setIndex] = useState(0);
  const opacity = useRef(new Animated.Value(0)).current;
  const shift = useRef(new Animated.Value(1)).current;
  // Une transition a la fois (double tap pendant l'animation ignore).
  const moving = useRef(false);

  // Texte des conditions (etape en dernier) : charge des la PREMIERE etape,
  // puis retente a chaque etape suivante s'il n'est toujours pas la (3 niveaux
  // de rattrapage, la derniere etant celle des conditions elle-meme). Jamais
  // sous le splash, qui ne fait aucune requete de plus qu'avant.
  const needsLegal = steps.some((s) => s.id === "legal");
  useEffect(() => {
    if (!needsLegal) return;
    const off = onSplashHidden(prefetchLegalDocument);
    return () => {
      off();
    };
  }, [index, needsLegal]);

  // Entree de l'etape courante (premiere etape comprise).
  useEffect(() => {
    shift.setValue(1);
    opacity.setValue(0);
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 320,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(shift, {
        toValue: 0,
        duration: 380,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start(() => {
      moving.current = false;
    });
  }, [index, opacity, shift]);

  const next = useCallback(() => {
    if (moving.current) return;
    if (index >= steps.length - 1) {
      onDone();
      return;
    }
    moving.current = true;
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 0,
        duration: 180,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(shift, {
        toValue: -1,
        duration: 200,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }),
    ]).start(() => setIndex((i) => i + 1));
  }, [index, steps.length, onDone, opacity, shift]);

  const step = steps[index];
  const Step = STEPS[step.id];
  const translateX = shift.interpolate({
    inputRange: [-1, 0, 1],
    outputRange: [-SHIFT, 0, SHIFT],
  });

  return (
    <View style={styles.root}>
      <OnboardingBackdrop heroTop={topInset + TOP_BAR_H} heroHeight={HERO_H} />
      <View style={[styles.topBar, { marginTop: topInset }]}>
        <Progress count={steps.length} index={index} />
      </View>
      <Animated.View style={[styles.step, { opacity, transform: [{ translateX }] }]}>
        {/* `key` : chaque etape repart de son propre etat (cases, chargement). */}
        <Step
          key={step.id}
          heroHeight={HERO_H}
          onNext={next}
          mode={step.mode}
          canSkip={CAN_SKIP}
        />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topBar: {
    height: TOP_BAR_H,
    justifyContent: "center",
    paddingHorizontal: 30,
  },
  progress: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  segments: { flexDirection: "row", gap: 6 },
  segment: {
    width: 26,
    height: 5,
    borderRadius: 3,
    backgroundColor: DS.accentAlpha(0.18),
  },
  segmentOn: { width: 38, backgroundColor: DS.welcomeInk },
  counter: {
    fontFamily: "PlusJakartaSans_600SemiBold",
    fontSize: 13,
    color: DS.slate600,
  },
  step: { flex: 1 },
});

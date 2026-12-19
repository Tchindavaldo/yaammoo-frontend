"use no memo"; // langue a chaud : le React Compiler figerait les textes t() (cf. architecture/i18n.md)
// Illustration d'une etape d'onboarding : medaillon blanc (icone de marque)
// dans deux anneaux translucides, pastille d'accent, et deux cartes
// flottantes qui montrent ce que l'autorisation apporte (ex. « Commande
// acceptee »). Les cartes ondulent doucement (boucle native, sans JS).
import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet, Text, View } from "react-native";
import { DS } from "@/src/theme/ds";
import { useLanguage } from "@/src/i18n";

type IconName = keyof typeof Ionicons.glyphMap;

export type HeroChip = {
  icon: IconName;
  label: string;
  /** Petite ligne sous le libelle (heure, distance…). */
  caption?: string;
};

type Props = {
  /** Hauteur reservee a l'illustration (px). */
  height: number;
  icon: IconName;
  /**
   * Pastille d'accent en haut a droite du medaillon : une icone, ou `dot`
   * (simple point, comme une notification non lue).
   */
  badge?: IconName | "dot";
  /** Carte en haut a gauche, puis carte en bas a droite. */
  chips: [HeroChip, HeroChip];
};

function FloatingChip({
  chip,
  position,
  rotate,
  delay,
}: {
  chip: HeroChip;
  /** Ancrage absolu dans l'illustration (top/left, bottom/right). */
  position: object;
  rotate: string;
  delay: number;
}) {
  const float = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(float, {
          toValue: 1,
          duration: 1600,
          delay,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(float, {
          toValue: 0,
          duration: 1600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [float, delay]);

  const translateY = float.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -6],
  });

  return (
    <Animated.View
      style={[styles.chip, position, { transform: [{ rotate }, { translateY }] }]}
    >
      <View style={styles.chipIcon}>
        <Ionicons name={chip.icon} size={15} color={DS.accent} />
      </View>
      <View>
        <Text style={styles.chipLabel} numberOfLines={1}>
          {chip.label}
        </Text>
        {chip.caption ? (
          <Text style={styles.chipCaption} numberOfLines={1}>
            {chip.caption}
          </Text>
        ) : null}
      </View>
    </Animated.View>
  );
}

export function OnboardingHero({ height, icon, badge, chips }: Props) {
  useLanguage();
  // Tailles proportionnelles a la place disponible (petits ecrans compris).
  const outer = Math.min(height - 8, 260);
  const inner = Math.round(outer * 0.72);
  const medal = Math.round(outer * 0.46);

  return (
    <View style={[styles.wrap, { height }]}>
      <View
        style={[
          styles.ring,
          styles.ringOuter,
          { width: outer, height: outer, borderRadius: outer / 2 },
        ]}
      />
      <View
        style={[
          styles.ring,
          styles.ringInner,
          { width: inner, height: inner, borderRadius: inner / 2 },
        ]}
      />
      <View
        style={[
          styles.medal,
          { width: medal, height: medal, borderRadius: medal / 2 },
        ]}
      >
        <Ionicons name={icon} size={Math.round(medal * 0.42)} color={DS.accent} />
        {badge === "dot" ? (
          <View style={styles.dot} />
        ) : badge ? (
          <View style={styles.badge}>
            <Ionicons name={badge} size={14} color={DS.onInk} />
          </View>
        ) : null}
      </View>

      <FloatingChip
        chip={chips[0]}
        delay={0}
        rotate="-3deg"
        position={{ top: height * 0.1, left: 0 }}
      />
      <FloatingChip
        chip={chips[1]}
        delay={700}
        rotate="3deg"
        position={{ bottom: height * 0.08, right: 0 }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  ring: { position: "absolute" },
  ringOuter: { backgroundColor: DS.welcomeRingSoft },
  ringInner: { backgroundColor: DS.welcomeRing },
  medal: {
    backgroundColor: DS.bg,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: DS.welcomeInk,
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.12,
    shadowRadius: 22,
    elevation: 8,
  },
  badge: {
    position: "absolute",
    top: 6,
    right: 6,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: DS.accent,
    borderWidth: 3,
    borderColor: DS.bg,
    alignItems: "center",
    justifyContent: "center",
  },
  dot: {
    position: "absolute",
    top: 12,
    right: 12,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: DS.accent,
    borderWidth: 3,
    borderColor: DS.bg,
  },
  chip: {
    position: "absolute",
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    maxWidth: "62%",
    backgroundColor: DS.bg,
    borderRadius: 16,
    paddingVertical: 9,
    paddingLeft: 9,
    paddingRight: 14,
    shadowColor: DS.welcomeInk,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 16,
    elevation: 5,
  },
  chipIcon: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: DS.accentWash,
    alignItems: "center",
    justifyContent: "center",
  },
  chipLabel: {
    fontFamily: "PlusJakartaSans_700Bold",
    fontSize: 12.5,
    color: DS.welcomeInk,
  },
  chipCaption: {
    fontFamily: "PlusJakartaSans_500Medium",
    fontSize: 11,
    color: DS.muted,
    marginTop: 1,
  },
});

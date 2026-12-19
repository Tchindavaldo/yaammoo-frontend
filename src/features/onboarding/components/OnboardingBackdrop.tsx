// Fond de l'onboarding. COPIE DEDIEE (R16) de `WelcomeDecor` (ecran
// d'accueil) : meme degrade chaud, memes halos, etoiles et dessins, pour que
// les etapes et l'accueil qui suit forment un seul decor. Ecarts : halo
// principal remonte derriere l'illustration, etoiles et dessins plus discrets
// places sur ses bords (le texte occupe le bas de l'ecran).
import { LinearGradient } from "expo-linear-gradient";
import React from "react";
import { Dimensions, StyleSheet, View } from "react-native";
import Svg, {
  Circle,
  Defs,
  G,
  Path,
  Rect,
  Stop,
  RadialGradient as SvgRadialGradient,
} from "react-native-svg";
import { DS } from "@/src/theme/ds";

const { width: W, height: H } = Dimensions.get("window");

function Sparkle({ size, style }: { size: number; style?: object }) {
  return (
    <View style={[{ position: "absolute", width: size, height: size }, style]}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Path
          d="M50 0 L60 40 L100 50 L60 60 L50 100 L40 60 L0 50 L40 40 Z"
          fill={DS.welcomeSparkle}
        />
      </Svg>
    </View>
  );
}

const strokeProps = {
  fill: "none",
  stroke: DS.welcomeDoodle,
  strokeWidth: 1.4,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

/**
 * @param heroTop ordonnee (px) du haut de l'illustration.
 * @param heroHeight sa hauteur : halo, etoiles et dessins s'y calent, quelle
 *   que soit la hauteur de l'ecran.
 */
export function OnboardingBackdrop({
  heroTop,
  heroHeight,
}: {
  heroTop: number;
  heroHeight: number;
}) {
  const heroCenterY = heroTop + heroHeight / 2;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <LinearGradient
        colors={[DS.welcomeTop, DS.welcomeMid, DS.welcomeBottom]}
        locations={[0, 0.5, 1]}
        style={StyleSheet.absoluteFill}
      />
      <Svg style={StyleSheet.absoluteFill} width={W} height={H}>
        <Defs>
          <SvgRadialGradient
            id="ob1"
            cx={W * 0.5}
            cy={heroCenterY}
            rx={W * 0.62}
            ry={W * 0.62}
            fx={W * 0.5}
            fy={heroCenterY}
            gradientUnits="userSpaceOnUse"
          >
            <Stop offset="0%" stopColor={DS.welcomeGlowPeach} stopOpacity={0.8} />
            <Stop offset="40%" stopColor={DS.welcomeGlowSand} stopOpacity={0.45} />
            <Stop offset="75%" stopColor={DS.welcomeGlowSand} stopOpacity={0} />
          </SvgRadialGradient>
          <SvgRadialGradient
            id="ob2"
            cx={W * 0.12}
            cy={H * 0.78}
            rx={W * 0.7}
            ry={W * 0.7}
            fx={W * 0.12}
            fy={H * 0.78}
            gradientUnits="userSpaceOnUse"
          >
            <Stop offset="0%" stopColor={DS.welcomeGlowRose} stopOpacity={0.4} />
            <Stop offset="65%" stopColor={DS.welcomeGlowRose} stopOpacity={0} />
          </SvgRadialGradient>
          <SvgRadialGradient
            id="ob3"
            cx={W * 0.92}
            cy={H * 0.9}
            rx={W * 0.7}
            ry={W * 0.7}
            fx={W * 0.92}
            fy={H * 0.9}
            gradientUnits="userSpaceOnUse"
          >
            <Stop offset="0%" stopColor={DS.welcomeGlowAmber} stopOpacity={0.55} />
            <Stop offset="65%" stopColor={DS.welcomeGlowAmber} stopOpacity={0} />
          </SvgRadialGradient>
        </Defs>
        <Rect x={0} y={0} width={W} height={H} fill="url(#ob1)" />
        <Rect x={0} y={0} width={W} height={H} fill="url(#ob2)" />
        <Rect x={0} y={0} width={W} height={H} fill="url(#ob3)" />
      </Svg>

      {/* Etoiles, comme sur l'accueil, en haut a droite de l'illustration
          (sous la barre de progression). */}
      <View style={[styles.sparkles, { top: heroTop + 8 }]}>
        <Sparkle size={16} style={{ top: 0, right: 0 }} />
        <Sparkle size={10} style={{ top: 26, right: 34 }} />
        <Sparkle size={6} style={{ top: 46, right: 6, opacity: 0.7 }} />
      </View>

      {/* Dessins de nourriture, sur les bords de l'illustration, entre les cartes. */}
      <View style={[styles.doodle, styles.burger, { top: heroTop + heroHeight * 0.42 }]}>
        <Svg viewBox="0 0 44 44" width="100%" height="100%">
          <G {...strokeProps}>
            <Path d="M6 22c0-7 7-12 16-12s16 5 16 12" />
            <Path d="M6 28h32" />
            <Path d="M8 32c2 2 5 2 7 0s5-2 7 0 5 2 7 0 5-2 7 0" />
            <Circle cx={14} cy={18} r={1} />
            <Circle cx={22} cy={15} r={1} />
            <Circle cx={30} cy={18} r={1} />
          </G>
        </Svg>
      </View>
      <View style={[styles.doodle, styles.donut, { top: heroTop + heroHeight * 0.36 }]}>
        <Svg viewBox="0 0 42 42" width="100%" height="100%">
          <G {...strokeProps}>
            <Circle cx={21} cy={21} r={14} />
            <Circle cx={21} cy={21} r={5} />
            <Path d="M9 16c1 1 2 1 3 0M14 11c1 1 2 1 3 0M28 10c1 1 2 1 3 0M33 16c1 1 2 1 3 0" />
          </G>
        </Svg>
      </View>
      <View style={[styles.doodle, styles.coffee, { top: heroTop + heroHeight * 0.72 }]}>
        <Svg viewBox="0 0 40 46" width="100%" height="100%">
          <G {...strokeProps}>
            <Path d="M10 16h22l-2 24a4 4 0 01-4 4H16a4 4 0 01-4-4L10 16z" />
            <Path d="M8 16h26" />
            <Path d="M16 8c0 2-2 2-2 4M22 6c0 2-2 2-2 4M28 8c0 2-2 2-2 4" />
          </G>
        </Svg>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sparkles: {
    position: "absolute",
    right: 30,
    width: 80,
    height: 56,
  },
  doodle: { position: "absolute" },
  burger: { left: "7%", width: 34, height: 34, opacity: 0.4 },
  donut: { right: "6%", width: 32, height: 32, opacity: 0.4 },
  coffee: { left: "5%", width: 28, height: 33, opacity: 0.35 },
});

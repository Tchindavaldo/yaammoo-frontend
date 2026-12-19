// Decor de l'ecran d'accueil (`app/(auth)/index.tsx`) : degrade chaud, halos
// radiaux, etoiles du coin haut droit et dessins de nourriture. Tous les
// elements sont en position absolue, poses directement dans le parent (le
// fragment ne cree pas de vue) : leurs `zIndex` se comparent a ceux du titre
// et du bonhomme de l'ecran.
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

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get("window");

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

function Doodle({
  children,
  style,
}: {
  children: React.ReactNode;
  style: object;
}) {
  return (
    <View style={[{ position: "absolute" }, style]} pointerEvents="none">
      {children}
    </View>
  );
}

/** Trait commun des dessins. */
const strokeProps = {
  fill: "none",
  stroke: DS.welcomeDoodle,
  strokeWidth: 1.4,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

export function WelcomeDecor() {
  return (
    <>
      {/* Base gradient */}
      <LinearGradient
        colors={[DS.welcomeTop, DS.welcomeMid, DS.welcomeBottom]}
        locations={[0, 0.5, 1]}
        style={StyleSheet.absoluteFill}
      />
      {/* Warm radial glows via SVG */}
      <Svg style={StyleSheet.absoluteFill} width={SCREEN_W} height={SCREEN_H}>
        <Defs>
          <SvgRadialGradient
            id="g1"
            cx={SCREEN_W * 0.6}
            cy={SCREEN_H * 0.58}
            rx={SCREEN_W * 0.7}
            ry={SCREEN_W * 0.7}
            fx={SCREEN_W * 0.6}
            fy={SCREEN_H * 0.58}
            gradientUnits="userSpaceOnUse"
          >
            <Stop offset="0%" stopColor={DS.welcomeGlowPeach} stopOpacity={0.85} />
            <Stop offset="35%" stopColor={DS.welcomeGlowSand} stopOpacity={0.55} />
            <Stop offset="70%" stopColor={DS.welcomeGlowSand} stopOpacity={0} />
          </SvgRadialGradient>
          <SvgRadialGradient
            id="g2"
            cx={SCREEN_W * 0.3}
            cy={SCREEN_H * 0.7}
            rx={SCREEN_W * 0.8}
            ry={SCREEN_W * 0.8}
            fx={SCREEN_W * 0.3}
            fy={SCREEN_H * 0.7}
            gradientUnits="userSpaceOnUse"
          >
            <Stop offset="0%" stopColor={DS.welcomeGlowRose} stopOpacity={0.55} />
            <Stop offset="65%" stopColor={DS.welcomeGlowRose} stopOpacity={0} />
          </SvgRadialGradient>
          <SvgRadialGradient
            id="g3"
            cx={SCREEN_W * 0.85}
            cy={SCREEN_H * 0.8}
            rx={SCREEN_W * 0.75}
            ry={SCREEN_W * 0.75}
            fx={SCREEN_W * 0.85}
            fy={SCREEN_H * 0.8}
            gradientUnits="userSpaceOnUse"
          >
            <Stop offset="0%" stopColor={DS.welcomeGlowAmber} stopOpacity={0.7} />
            <Stop offset="65%" stopColor={DS.welcomeGlowAmber} stopOpacity={0} />
          </SvgRadialGradient>
        </Defs>
        <Rect x={0} y={0} width={SCREEN_W} height={SCREEN_H} fill="url(#g1)" />
        <Rect x={0} y={0} width={SCREEN_W} height={SCREEN_H} fill="url(#g2)" />
        <Rect x={0} y={0} width={SCREEN_W} height={SCREEN_H} fill="url(#g3)" />
      </Svg>

      {/* Sparkles top-right */}
      <View style={styles.sparkles} pointerEvents="none">
        <Sparkle size={18} style={{ top: 0, right: 0 }} />
        <Sparkle size={12} style={{ top: 28, right: 38 }} />
        <Sparkle size={7} style={{ top: 50, right: 8, opacity: 0.7 }} />
      </View>

      {/* Doodles */}
      <Doodle style={styles.burger}>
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
      </Doodle>

      <Doodle style={styles.donut}>
        <Svg viewBox="0 0 42 42" width="100%" height="100%">
          <G {...strokeProps}>
            <Circle cx={21} cy={21} r={14} />
            <Circle cx={21} cy={21} r={5} />
            <Path d="M9 16c1 1 2 1 3 0M14 11c1 1 2 1 3 0M28 10c1 1 2 1 3 0M33 16c1 1 2 1 3 0" />
          </G>
        </Svg>
      </Doodle>

      <Doodle style={styles.coffee}>
        <Svg viewBox="0 0 40 46" width="100%" height="100%">
          <G {...strokeProps}>
            <Path d="M10 16h22l-2 24a4 4 0 01-4 4H16a4 4 0 01-4-4L10 16z" />
            <Path d="M8 16h26" />
            <Path d="M16 8c0 2-2 2-2 4M22 6c0 2-2 2-2 4M28 8c0 2-2 2-2 4" />
          </G>
        </Svg>
      </Doodle>

      <Doodle style={styles.croissant}>
        <Svg viewBox="0 0 38 30" width="100%" height="100%">
          <G {...strokeProps}>
            <Path d="M4 22c4-12 16-18 30-16-2 14-12 22-26 22l-4-6z" />
            <Path d="M12 18l4-6M18 20l4-6M24 20l4-6" />
          </G>
        </Svg>
      </Doodle>
    </>
  );
}

const styles = StyleSheet.create({
  sparkles: {
    position: "absolute",
    top: 70,
    right: 40,
    width: 90,
    height: 60,
    zIndex: 4,
  },
  burger: {
    top: "50%",
    right: "28%",
    width: 38,
    height: 38,
    opacity: 0.5,
    zIndex: 2,
  },
  donut: {
    top: "56%",
    right: "6%",
    width: 38,
    height: 38,
    opacity: 0.55,
    zIndex: 2,
  },
  coffee: {
    top: "60%",
    left: "8%",
    width: 34,
    height: 40,
    opacity: 0.5,
    zIndex: 2,
  },
  croissant: {
    top: "50%",
    left: "30%",
    width: 34,
    height: 28,
    opacity: 0.45,
    zIndex: 2,
  },
});

import React from "react";
import { StyleSheet, View } from "react-native";
import { CardSkeleton } from "@/src/components/CardSkeleton";

/** Bulles fictives du premier chargement. */
const BUBBLES: { width: `${number}%`; height: number; mine: boolean }[] = [
  { width: "58%", height: 44, mine: false },
  { width: "46%", height: 44, mine: true },
  { width: "68%", height: 62, mine: true },
  { width: "52%", height: 44, mine: false },
  { width: "40%", height: 44, mine: true },
];

export const ChatSkeleton: React.FC = () => (
  <View style={styles.root}>
    {BUBBLES.map(({ width, height, mine }, i) => (
      <View key={i} style={[styles.bubble, { width, height }, mine && styles.mine]}>
        <CardSkeleton radius={18} />
      </View>
    ))}
  </View>
);

const styles = StyleSheet.create({
  root: { flex: 1, gap: 10, paddingHorizontal: 16, paddingTop: 14 },
  bubble: { borderRadius: 18, overflow: "hidden" },
  mine: { alignSelf: "flex-end" },
});

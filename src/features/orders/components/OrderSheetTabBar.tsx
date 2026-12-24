import React from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { DS } from "@/src/theme/ds";

/**
 * Barre d'onglets du détail client (`OrderBottomSheet`). Sortie du sheet (R4),
 * même rendu. Police et écarts serrés pour que 5 onglets (Livraison à Livreur)
 * tiennent dans 360 pt ; au-delà, la barre défile (jusqu'à 6 avec « Contact » et « Suivi » sur une ligne multi-commandes).
 */

export type OrderSheetTab =
  | "livraison"
  | "contact"
  | "commandes"
  | "montant"
  | "suivi"
  | "livreur"
  | "noter";

type Props = {
  /** `dot` : quelque chose attend dans cet onglet (message non lu). */
  tabs: { key: OrderSheetTab; label: string; dot?: boolean }[];
  active: OrderSheetTab;
  onChange: (tab: OrderSheetTab) => void;
};

export function OrderSheetTabBar({ tabs, active, onChange }: Props) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.tabBar}
      contentContainerStyle={styles.tabBarContent}
    >
      {tabs.map(({ key, label, dot }) => (
        <TouchableOpacity
          key={key}
          style={[styles.tab, active === key && styles.tabActive]}
          onPress={() => onChange(key)}
        >
          <Text style={[styles.tabText, active === key && styles.tabTextActive]}>
            {label}
          </Text>
          {dot ? <View style={styles.dot} /> : null}
        </TouchableOpacity>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    flexGrow: 0,
    borderBottomWidth: 1,
    borderColor: DS.gray100,
  },
  tabBarContent: {
    flexDirection: "row",
    paddingHorizontal: 20,
    gap: 14,
  },
  tab: {
    paddingVertical: 12,
    borderBottomWidth: 2,
    borderBottomColor: "transparent",
  },
  tabActive: {
    borderBottomColor: DS.ink,
  },
  tabText: {
    fontSize: 13,
    fontWeight: "600",
    color: DS.faint,
  },
  tabTextActive: {
    color: DS.ink,
  },
  // Hors du flux : le point n'élargit pas l'onglet.
  dot: {
    position: "absolute",
    top: 10,
    right: -9,
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: DS.accent,
  },
});

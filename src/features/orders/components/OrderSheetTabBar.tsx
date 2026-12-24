import React from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { DS } from "@/src/theme/ds";

/**
 * Barre d'onglets du détail client (`OrderBottomSheet`). Sortie du sheet (R4),
 * même rendu. Défile horizontalement si les onglets visibles dépassent la
 * largeur (jusqu'à 6 avec « Contact » et « Suivi » sur une ligne multi-commandes).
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
  },
  tab: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginRight: 24,
    paddingVertical: 12,
    borderBottomWidth: 2,
    borderBottomColor: "transparent",
  },
  tabActive: {
    borderBottomColor: DS.ink,
  },
  tabText: {
    fontSize: 14,
    fontWeight: "600",
    color: DS.faint,
  },
  tabTextActive: {
    color: DS.ink,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: DS.accent,
  },
});

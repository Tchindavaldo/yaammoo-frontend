import React from "react";
import { ScrollView, Text, TouchableOpacity, View } from "react-native";
import { styles } from "./DriverOrderBottomSheet.styles";

export type DriverOrderTab = "livraison" | "contact" | "commandes" | "montant" | "livreur";

export type DriverOrderTabItem = {
  key: DriverOrderTab;
  label: string;
  /** Point orange : quelque chose attend dans cet onglet (message non lu). */
  dot?: boolean;
};

type Props = {
  tabs: DriverOrderTabItem[];
  active: DriverOrderTab;
  onSelect: (tab: DriverOrderTab) => void;
};

/** Onglets de la fiche commande du livreur (copie de `OrderSheetTabBar`, R16). */
export function DriverOrderTabBar({ tabs, active, onSelect }: Props) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.tabs}
      contentContainerStyle={styles.tabsContent}
    >
      {tabs.map(({ key, label, dot }) => (
        <TouchableOpacity
          key={key}
          style={[styles.tab, active === key && styles.tabActive]}
          onPress={() => onSelect(key)}
          accessibilityRole="tab"
          accessibilityState={{ selected: active === key }}
        >
          <Text style={[styles.tabText, active === key && styles.tabTextActive]}>{label}</Text>
          {dot ? <View style={styles.tabDot} /> : null}
        </TouchableOpacity>
      ))}
    </ScrollView>
  );
}

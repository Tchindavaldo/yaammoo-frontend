import React from "react";
import { Text, TouchableOpacity, useWindowDimensions, View } from "react-native";
import { styles } from "./DriverOrderBottomSheet.styles";

export type DriverOrderTab =
  | "livraison"
  | "itineraire"
  | "contact"
  | "commandes"
  | "montant"
  | "livreur";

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

/** Taille du texte pour que tous les onglets tiennent sur la largeur (mesures en Manrope 600). */
const textSize = (count: number, width: number) => {
  if (count <= 4) return 14;
  if (count === 5) return width >= 385 ? 14 : 13;
  return 12;
};

/**
 * Onglets de la fiche commande du livreur (copie de `OrderSheetTabBar`, R16).
 * Jamais de defilement : cinq ou six onglets se resserrent.
 */
export function DriverOrderTabBar({ tabs, active, onSelect }: Props) {
  const { width } = useWindowDimensions();
  const fontSize = textSize(tabs.length, width);
  return (
    <View style={[styles.tabs, tabs.length > 4 && styles.tabsTight]}>
      {tabs.map(({ key, label, dot }) => (
        <TouchableOpacity
          key={key}
          style={[styles.tab, active === key && styles.tabActive]}
          onPress={() => onSelect(key)}
          accessibilityRole="tab"
          accessibilityState={{ selected: active === key }}
        >
          <Text
            style={[styles.tabText, { fontSize }, active === key && styles.tabTextActive]}
            numberOfLines={1}
            maxFontSizeMultiplier={1}
          >
            {label}
          </Text>
          {dot ? <View style={styles.tabDot} /> : null}
        </TouchableOpacity>
      ))}
    </View>
  );
}

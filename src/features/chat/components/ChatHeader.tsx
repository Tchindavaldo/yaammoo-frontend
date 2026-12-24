"use no memo"; // langue a chaud : le React Compiler figerait les textes t() (cf. architecture/i18n.md)
import React from "react";
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { HeaderPill } from "@/src/components/molecules/HeaderPill";
import { TabHeader } from "@/src/components/molecules/TabHeader";
import { t, useLanguage } from "@/src/i18n";
import { Theme } from "@/src/theme";
import { DS } from "@/src/theme/ds";

interface Props {
  title: string;
  subtitle?: string;
  /** Absent : pas d'appel possible pour cette commande, pas de bouton. */
  onCall?: () => void;
  /** Appel demande au serveur, pas encore lance. */
  calling: boolean;
  onClose: () => void;
  onHeightChange: (height: number) => void;
}

/** En-tete de la discussion : un nom long se coupe, les boutons restent entiers. */
export const ChatHeader: React.FC<Props> = ({
  title,
  subtitle,
  onCall,
  calling,
  onClose,
  onHeightChange,
}) => {
  useLanguage();
  return (
    <TabHeader onHeightChange={onHeightChange}>
      <View style={styles.row}>
        <View style={styles.texts}>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          {!!subtitle && (
            <Text style={styles.subtitle} numberOfLines={1}>
              {subtitle}
            </Text>
          )}
        </View>
        {!!onCall && (
          <TouchableOpacity
            style={styles.call}
            onPress={onCall}
            disabled={calling}
            activeOpacity={0.7}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={t("Appeler")}
            accessibilityState={{ busy: calling }}
          >
            {calling ? (
              <ActivityIndicator size="small" color={DS.accent} />
            ) : (
              <Ionicons name="call" size={17} color={DS.accent} />
            )}
          </TouchableOpacity>
        )}
        <HeaderPill label={t("Retour")} icon="arrow-back-outline" onPress={onClose} />
      </View>
    </TabHeader>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  texts: { flex: 1 },
  title: { fontSize: 22, fontWeight: "bold", color: Theme.colors.dark },
  subtitle: { marginTop: 2, fontSize: 13, fontWeight: "600", color: DS.muted },
  call: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: DS.accentTint,
  },
});

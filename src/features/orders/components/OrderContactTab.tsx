"use no memo"; // langue a chaud : le React Compiler figerait les textes t() (cf. architecture/i18n.md)
import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useDriverName } from "@/src/features/calls/hooks/useDriverName";
import { openFullScreenSettings, useOrderCall } from "@/src/features/calls/hooks/useOrderCall";
import { canCallAbout } from "@/src/features/calls/utils/orderContact";
import { t, useLanguage } from "@/src/i18n";
import { DS } from "@/src/theme/ds";
import type { Commande } from "@/src/types";
import { orderNumberOf } from "../utils/orderNumber";

type Props = {
  order: Commande;
  unread: number;
  /** Ouvre la discussion ; `name` evite un titre vide pendant son chargement. */
  onMessage: (name: string) => void;
};

/**
 * Onglet « Contact » du CLIENT : appeler le livreur ou lui ecrire. Deux lignes,
 * chacune ouvre sa propre interface (ecran d'appel, discussion).
 * Copie cote livreur : `DriverContactTab` (R16).
 */
export function OrderContactTab({ order, unread, onMessage }: Props) {
  useLanguage();
  const { available, ongoing, starting, phone, fullScreenBlocked, call, callByPhone } =
    useOrderCall(order.id);
  const callable = canCallAbout(order);
  const number = orderNumberOf(order);
  const driverName = useDriverName(order);

  return (
    <View style={styles.container}>
      <View>
        <Text style={styles.name} numberOfLines={1}>
          {driverName || t("Votre livreur")}
        </Text>
        {number ? (
          <Text style={styles.number}>{t("Commande {{number}}", { number })}</Text>
        ) : null}
      </View>

      {available &&
        (phone ? (
          <ContactRow
            icon="call"
            title={t("Appeler par téléphone")}
            hint={`${t("Livreur injoignable par internet")}. ${t("Appel normal, au tarif de votre opérateur.")}`}
            onPress={callByPhone}
          />
        ) : (
          <ContactRow
            icon="call"
            title={ongoing ? t("Revenir à l'appel") : t("Appeler")}
            hint={
              ongoing
                ? t("Appel en cours")
                : callable
                  ? t("Par internet, sans crédit d'appel")
                  : t("Disponible pendant la livraison")
            }
            busy={starting}
            disabled={!callable && !ongoing}
            onPress={call}
          />
        ))}

      <ContactRow
        icon="chatbubble-ellipses"
        title={t("Message")}
        hint={t("Texte ou note vocale")}
        badge={unread}
        onPress={() => onMessage(driverName)}
      />

      {available && fullScreenBlocked ? (
        <TouchableOpacity onPress={openFullScreenSettings} hitSlop={8}>
          <Text style={styles.setting}>
            {t("Afficher les appels quand le téléphone est verrouillé")}
          </Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

type RowProps = {
  icon: "call" | "chatbubble-ellipses";
  title: string;
  hint: string;
  badge?: number;
  busy?: boolean;
  disabled?: boolean;
  onPress: () => void;
};

function ContactRow({ icon, title, hint, badge = 0, busy, disabled, onPress }: RowProps) {
  return (
    <TouchableOpacity
      style={[styles.row, disabled && styles.rowDisabled]}
      onPress={onPress}
      disabled={disabled || busy}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled, busy: !!busy }}
    >
      <View style={styles.icon}>
        <Ionicons name={icon} size={20} color={DS.accent} />
      </View>
      <View style={styles.texts}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.hint}>{hint}</Text>
      </View>
      {busy ? (
        <ActivityIndicator size="small" color={DS.accent} />
      ) : badge > 0 ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{badge > 99 ? "99+" : badge}</Text>
        </View>
      ) : (
        <Ionicons name="chevron-forward" size={18} color={DS.faint} />
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12, paddingTop: 16 },
  name: { fontSize: 16, fontWeight: "700", color: DS.ink },
  number: { fontSize: 12, color: DS.muted, marginTop: 2 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 16,
    backgroundColor: DS.surface,
  },
  rowDisabled: { opacity: 0.5 },
  icon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: DS.accentTint,
  },
  texts: { flex: 1 },
  title: { fontSize: 15, fontWeight: "700", color: DS.ink },
  hint: { fontSize: 12, color: DS.muted, marginTop: 2 },
  badge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    paddingHorizontal: 6,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: DS.accent,
  },
  badgeText: { fontSize: 11, fontWeight: "800", color: DS.bg },
  setting: { fontSize: 12, fontWeight: "600", color: DS.accent, textAlign: "center", padding: 4 },
});

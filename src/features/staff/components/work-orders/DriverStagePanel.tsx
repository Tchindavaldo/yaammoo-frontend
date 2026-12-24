"use no memo"; // langue a chaud : le React Compiler figerait les textes t() (cf. architecture/i18n.md)
import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useMemo, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { DriverOrderCard } from "@/src/features/driver/components/DriverOrderCard";
import type { DateOption } from "@/src/features/driver/components/DriverOrderPanel";
import { GroupStatusCounts } from "@/src/features/driver/components/GroupStatusCounts";
import { useTabBarHeight } from "@/src/hooks/useTabBarHeight";
import { dateLocale, t, useLanguage } from "@/src/i18n";
import { DS } from "@/src/theme/ds";
import { Commande } from "@/src/types";

interface DriverStagePanelProps {
  /** Commandes DEJA filtrees sur le statut de l'onglet (Attente / En cours / Termine). */
  orders: Commande[];
  loading: boolean;
  onRefresh: () => void;
  onUpdateStatus: (orderId: string, status: string) => Promise<void | boolean>;
  selectedDate: string | null;
  onDatesChange?: (dates: DateOption[]) => void;
  topOffset?: number;
  /** Filtre par boutique (fastFoodId) ; null = toutes. */
  storeFilter?: string | null;
  /** "express", un creneau ("12h"), ou null = toutes. */
  periodFilter?: string | null;
  /** Texte affiche quand l'onglet est vide. */
  emptyText: string;
}

const isoOf = (order: Commande): string => {
  const d = new Date(order.delivery?.date || order.createdAt || Date.now());
  return (isNaN(d.getTime()) ? new Date() : d).toISOString().substring(0, 10);
};

const slotOf = (order: Commande): string => {
  const d = (order as any).delivery;
  return d?.type === "express" ? "express" : d?.time || d?.hour || t("À définir");
};

/** Une carte par client. */
const groupByUser = (orders: Commande[]): Commande[][] => {
  const map: Record<string, Commande[]> = {};
  orders.forEach((o) => {
    const key = o.userId || o.userData?.email || o.id;
    (map[key] ??= []).push(o);
  });
  return Object.values(map);
};

/**
 * COPIE DEDIEE (R16) de `DriverOrderPanel` pour la navbar du mode livreur :
 * deroules Express / creneaux SANS les sous-tabs En attente / En cours /
 * Termine, le statut etant deja choisi par l'onglet de la navbar.
 */
export const DriverStagePanel: React.FC<DriverStagePanelProps> = ({
  orders,
  loading,
  onRefresh,
  onUpdateStatus,
  selectedDate,
  onDatesChange,
  topOffset = 0,
  storeFilter = null,
  periodFilter = null,
  emptyText,
}) => {
  const i18nLang = useLanguage();
  const tabBarHeight = useTabBarHeight();
  const [expandedGroupId, setExpandedGroupId] = useState<string | null>("express");
  const todayISO = new Date().toISOString().substring(0, 10);

  const filteredOrders = useMemo(
    () =>
      orders.filter(
        (o) =>
          (!storeFilter || o.fastFoodId === storeFilter) && (!periodFilter || slotOf(o) === periodFilter),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [orders, storeFilter, periodFilter, i18nLang],
  );

  // Dates du sheet de filtre : futures, aujourd'hui, puis passees (recentes d'abord).
  const datesKey = useMemo(() => {
    const all = [...new Set(filteredOrders.map(isoOf))].sort();
    const past = all.filter((d) => d < todayISO).reverse();
    return [
      ...all.filter((d) => d > todayISO),
      ...all.filter((d) => d === todayISO),
      ...past,
    ].join(",");
  }, [filteredOrders, todayISO]);

  useEffect(() => {
    onDatesChange?.(
      datesKey
        .split(",")
        .filter(Boolean)
        .map((iso) => ({
          iso,
          label: new Date(iso).toLocaleDateString(dateLocale(), { day: "numeric", month: "long" }),
        })),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [datesKey, i18nLang]);

  // Deroules : Express d'abord, puis un par creneau (livraisons seulement).
  const groups = useMemo(() => {
    const bySlot: Record<string, Commande[]> = {};
    filteredOrders.forEach((o) => {
      if ((o as any).delivery?.status !== true) return;
      if (isoOf(o) !== (selectedDate || todayISO)) return;
      (bySlot[slotOf(o)] ??= []).push(o);
    });
    const { express, ...slots } = bySlot;
    return [
      ...(express ? [{ id: "express", title: "Express", orders: express }] : []),
      ...Object.entries(slots).map(([slot, list]) => ({ id: `slot_${slot}`, title: slot, orders: list })),
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filteredOrders, selectedDate, todayISO, i18nLang]);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingTop: topOffset + 15, paddingBottom: tabBarHeight }}
      scrollIndicatorInsets={{ top: topOffset }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={onRefresh} progressViewOffset={topOffset} />}
    >
      {groups.length === 0 ? (
        <View style={styles.emptyState}>
          <Ionicons name="bicycle-outline" size={50} color={DS.muted} />
          <Text style={styles.emptyText}>{emptyText}</Text>
        </View>
      ) : (
        groups.map((group) => {
          const isExpanded = expandedGroupId === group.id;
          return (
            <View key={group.id} style={styles.group}>
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => setExpandedGroupId(isExpanded ? null : group.id)}
                style={styles.groupHeader}
              >
                <Ionicons name={isExpanded ? "chevron-down" : "chevron-forward"} size={12} color={DS.muted} />
                <Text style={styles.groupTitle}>{group.title}</Text>
                <GroupStatusCounts orders={group.orders} />
              </TouchableOpacity>

              {isExpanded && (
                <View style={styles.cards}>
                  {groupByUser(group.orders).map((userOrders) => (
                    <DriverOrderCard
                      key={userOrders[0].id}
                      order={userOrders[0]}
                      allOrders={userOrders}
                      onUpdateStatus={async (status) => {
                        await Promise.all(userOrders.map((o) => onUpdateStatus(o.id, status)));
                      }}
                    />
                  ))}
                </View>
              )}
            </View>
          );
        })
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: DS.bg },
  emptyState: { alignItems: "center", paddingTop: 60, gap: 12 },
  emptyText: { fontSize: 14, color: DS.muted },
  group: { marginBottom: 15 },
  groupHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: DS.slate100,
    marginBottom: 4,
  },
  groupTitle: { fontSize: 12, fontWeight: "700", color: DS.ink },
  cards: { gap: 6, marginTop: 6 },
});

"use no memo"; // langue a chaud : le React Compiler figerait les textes t() (cf. architecture/i18n.md)
import React, { useState } from "react";
import {
  ScrollView,
  Text,
  TouchableOpacity,
  View,
  type GestureResponderHandlers,
} from "react-native";
import { merchantChipNumberOf } from "@/src/features/orders/utils/orderNumber";
import { t, useLanguage } from "@/src/i18n";
import type { Commande } from "@/src/types";
import type { DeliveryUser } from "../../merchant/utils/merchantOrderSheetData";
import { CHIP_STEP, styles } from "./DriverOrderBottomSheet.styles";

type Props = {
  client: DeliveryUser;
  orders: Commande[];
  selected: number;
  onSelect: (index: number) => void;
  /** Glisser l'en-tete vers le bas ferme la sheet. */
  dragHandlers: GestureResponderHandlers;
};

/**
 * En-tete de la fiche commande du livreur : le client et, pour un groupe, une puce
 * par commande. Copie de l'en-tete marchand sans la corbeille (R16) : un livreur
 * n'annule pas une commande.
 */
export function DriverOrderSheetHeader({
  client,
  orders,
  selected,
  onSelect,
  dragHandlers,
}: Props) {
  useLanguage();
  const [chips, setChips] = useState({ content: 0, viewport: 0, scrolled: 0 });
  const several = orders.length > 1;
  // Puces encore cachees a droite.
  const hidden = Math.floor(
    Math.max(0, chips.content - chips.viewport - chips.scrolled) / CHIP_STEP + 0.5,
  );

  return (
    <View {...dragHandlers} style={styles.header}>
      <View style={[styles.avatar, { backgroundColor: client.avColor }]}>
        <Text style={[styles.avatarText, { color: client.avTextColor }]}>{client.initials}</Text>
        <View style={[styles.avatarBadge, { backgroundColor: client.badgeColor }]}>
          <Text style={styles.avatarBadgeText}>{client.orderCount}</Text>
        </View>
      </View>

      <View style={styles.headerTexts}>
        <Text style={styles.title} numberOfLines={1}>
          {several ? client.headline : (merchantChipNumberOf(orders[0]) ?? client.name)}
        </Text>
        {several ? (
          <View style={styles.chipsRow}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.chips}
              contentContainerStyle={styles.chipsContent}
              scrollEventThrottle={32}
              onContentSizeChange={(content) => setChips((c) => ({ ...c, content }))}
              onLayout={(e) => {
                const viewport = e.nativeEvent.layout.width;
                setChips((c) => ({ ...c, viewport }));
              }}
              onScroll={(e) => {
                const scrolled = e.nativeEvent.contentOffset.x;
                setChips((c) => ({ ...c, scrolled }));
              }}
            >
              {orders.map((order, index) => {
                const active = index === selected;
                return (
                  <TouchableOpacity
                    key={order.id}
                    style={[styles.chip, active && styles.chipActive]}
                    onPress={() => onSelect(index)}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {merchantChipNumberOf(order) ??
                        t("Cmd {{number}}", { number: (order as any).rank ?? index + 1 })}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
            {hidden > 0 ? (
              <View style={styles.chipMore}>
                <Text style={styles.chipMoreText}>+{hidden}</Text>
              </View>
            ) : null}
          </View>
        ) : (
          <Text style={styles.subtitle} numberOfLines={1}>
            {client.headline}
          </Text>
        )}
      </View>
    </View>
  );
}

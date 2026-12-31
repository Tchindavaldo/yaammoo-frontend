"use no memo"; // langue a chaud : le React Compiler figerait les textes t() (cf. architecture/i18n.md)
import { useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { GlobalToastHost } from "@/src/components/GlobalToastHost";
import { SafeAreaDebugBand } from "@/src/components/SafeAreaDebugBand";
import { canWriteAbout } from "@/src/features/calls/utils/orderContact";
import { useChatUnread } from "@/src/features/chat/context/ChatContext";
import { DriverInfoTab } from "@/src/features/orders/components/DriverInfoTab";
import { useSheetSafeInsets } from "@/src/hooks/usePageBottomInset";
import { useSheetAnimation } from "@/src/hooks/useSheetAnimation";
import { t, useLanguage } from "@/src/i18n";
import { useSheetToClose } from "@/src/services/openSheets";
import type { Commande } from "@/src/types";
import { CommandesTab } from "../../merchant/components/MerchantOrderCommandesTab";
import { MontantTab } from "../../merchant/components/MerchantOrderMontantTab";
import { buildUser } from "../../merchant/utils/merchantOrderSheetData";
import { orderGroupKey } from "../../merchant/utils/orderGroupKey";
import { useDriverStops } from "../hooks/useDriverStops";
import { DriverContactTab } from "./DriverContactTab";
import { DriverDeliveryTab } from "./DriverDeliveryTab";
import { SHEET_HEIGHT, styles } from "./DriverOrderBottomSheet.styles";
import { DriverOrderSheetHeader } from "./DriverOrderSheetHeader";
import { DriverOrderTabBar, type DriverOrderTab, type DriverOrderTabItem } from "./DriverOrderTabBar";
import { DriverRouteTab } from "./DriverRouteTab";

type Props = {
  order: Commande;
  /** Toutes les commandes du même client dans le groupe (livraison groupée). */
  allOrders?: Commande[];
  /** Onglet a l'ouverture (« Contact » depuis un appel manque ou un lien). */
  initialTab?: DriverOrderTab;
  /** Appele une fois la sheet redescendue : l'appelant la demonte. */
  onClose: () => void;
};

/** Commandes qui ne comptent pas dans le recapitulatif d'un groupe. */
const IGNORED = ["pendingToBuy", "cancelByUser", "cancelByFastFood"];

const noop = () => {};

/**
 * Fiche commande du LIVREUR : ou recuperer et livrer, itineraire, contacter le
 * client, quoi remettre, combien. Copie dediee de la fiche marchand (R16), en
 * lecture : ni validation ni annulation. Montee seulement quand elle est ouverte (architecture/driver.md).
 */
export function DriverOrderBottomSheet({
  order,
  allOrders,
  initialTab = "livraison",
  onClose,
}: Props) {
  useLanguage();
  const router = useRouter();
  const { bottom: bottomInset } = useSheetSafeInsets();
  const { unreadOf } = useChatUnread();

  // ─── Commande affichee : suivie par son id, la liste peut changer dessous ───
  const orders = allOrders?.length ? allOrders : [order];
  const [selectedId, setSelectedId] = useState(order.id);
  const selected = Math.max(
    0,
    orders.findIndex((o) => o.id === selectedId),
  );
  const current = orders[selected];
  const client = buildUser(current);
  const { pickup, dropoff, current: stop } = useDriverStops(current, client);

  // ─── Fermeture : voile en fondu, sheet qui redescend, puis demontage ───────
  const [open, setOpen] = useState(true);
  const { mounted, backdropStyle, sheetStyle, onSheetLayout } = useSheetAnimation(open);
  const afterClose = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (mounted) return;
    onClose();
    afterClose.current?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted]);

  // Notification ou lien touche pendant l'ouverture : la page demandee s'ouvrirait SOUS la sheet.
  useSheetToClose(true, onClose);

  const close = () => setOpen(false);

  const drag = useRef(new Animated.Value(0)).current;
  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => g.dy > 5 && g.dy > Math.abs(g.dx),
      onPanResponderMove: (_, g) => drag.setValue(Math.max(0, g.dy)),
      onPanResponderRelease: (_, g) => {
        if (g.dy > 100) setOpen(false);
        else Animated.spring(drag, { toValue: 0, useNativeDriver: true }).start();
      },
      onPanResponderTerminate: () => {
        Animated.spring(drag, { toValue: 0, useNativeDriver: true }).start();
      },
    }),
  ).current;

  // ─── Onglets ───────────────────────────────────────────────────────────────
  const [wanted, setWanted] = useState<DriverOrderTab>(initialTab);
  const unread = unreadOf({ driverId: current.driverId, clientId: current.userId });
  const sameGroup = orders.filter(
    (o) => !IGNORED.includes(o.status) && orderGroupKey(o) === orderGroupKey(current),
  );
  const amountOrders = sameGroup.length ? sameGroup : [current];
  const tabs = (
    [
      { key: "livraison", label: t("Livraison"), show: true },
      {
        key: "itineraire",
        label: t("Itinéraire"),
        show: !!stop && !IGNORED.includes(current.status),
      },
      {
        key: "contact",
        label: t("Contact"),
        show: canWriteAbout(current) || unread > 0,
        dot: unread > 0,
      },
      { key: "commandes", label: t("Commande"), show: true },
      { key: "montant", label: t("Montant"), show: amountOrders.length > 1 },
      {
        key: "livreur",
        label: t("Livreur"),
        show: current.status === "delivering" || current.status === "delivered",
      },
    ] as (DriverOrderTabItem & { show: boolean })[]
  ).filter((item) => item.show);
  const tab = tabs.some((item) => item.key === wanted) ? wanted : "livraison";

  // ─── Montants de la commande affichee (memes regles que la fiche marchand) ──
  const offer = (current as any).deliveryOffer;
  const deliveryOffered = offer?.active === true && offer?.coveredBy === "fastfood";
  const deliveryGroupId = (current as any).deliveryGroupId;
  const deliveryGrouped =
    !!deliveryGroupId &&
    orders.filter((o) => (o as any).deliveryGroupId === deliveryGroupId).length > 1;
  const billableDelivery = deliveryOffered || deliveryGrouped ? 0 : (client.deliveryPrice ?? 0);
  const itemsTotal = client.orders.reduce((sum, o) => sum + (o.unitPrice || 0) * o.qty, 0);

  const openChat = () => {
    afterClose.current = () =>
      router.push({
        pathname: "/chat/[orderId]",
        params: {
          orderId: current.id,
          driverId: current.driverId ?? "",
          clientId: current.userId,
          name: client.name,
        },
      });
    close();
  };

  const renderTab = () => {
    if (tab === "commandes") {
      return (
        <CommandesTab
          key={current.id}
          orders={client.orders}
          total={itemsTotal + billableDelivery}
          zone={client.zone}
          deliveryPrice={client.deliveryPrice}
          deliveryOffered={deliveryOffered}
          deliveryGrouped={deliveryGrouped}
          onFullyScrolled={noop}
          canValidate={false}
          checked
          validating={false}
          onValidate={noop}
        />
      );
    }
    if (tab === "montant") return <MontantTab orders={amountOrders} />;
    if (tab === "itineraire" && stop) {
      return <DriverRouteTab key={`${current.id}-${stop.kind}`} stop={stop} />;
    }
    return (
      <ScrollView
        key={tab}
        style={styles.content}
        contentContainerStyle={{ paddingTop: tab === "livreur" ? 16 : 0, paddingBottom: 0 }}
        showsVerticalScrollIndicator={false}
      >
        {tab === "contact" ? (
          <DriverContactTab
            order={current}
            clientName={client.name}
            unread={unread}
            onMessage={openChat}
          />
        ) : tab === "livreur" ? (
          <DriverInfoTab order={current} allowRating={false} />
        ) : (
          <DriverDeliveryTab
            client={client}
            pickup={pickup}
            dropoff={dropoff}
            onRoute={() => setWanted("itineraire")}
          />
        )}
      </ScrollView>
    );
  };

  return (
    <Modal visible={mounted} transparent animationType="none" onRequestClose={close}>
      <View style={StyleSheet.absoluteFill}>
        <Animated.View style={[styles.overlay, backdropStyle]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={close} />
        </Animated.View>

        <Animated.View
          style={[StyleSheet.absoluteFill, { transform: [{ translateY: drag }] }]}
          pointerEvents="box-none"
        >
          <Animated.View
            onLayout={onSheetLayout}
            style={[
              styles.sheet,
              { height: SHEET_HEIGHT + bottomInset, paddingBottom: bottomInset },
              sheetStyle,
            ]}
          >
            <DriverOrderSheetHeader
              client={client}
              orders={orders}
              selected={selected}
              onSelect={(index) => setSelectedId(orders[index].id)}
              dragHandlers={pan.panHandlers}
            />
            <DriverOrderTabBar tabs={tabs} active={tab} onSelect={setWanted} />
            {renderTab()}
            <SafeAreaDebugBand />
          </Animated.View>
        </Animated.View>
      </View>
      {/* Toast global au premier plan (Android). */}
      <GlobalToastHost modal />
    </Modal>
  );
}

"use no memo"; // langue a chaud : le React Compiler figerait les textes t() (cf. architecture/i18n.md)
import { ActivityIndicator } from "@/src/components/CustomActivityIndicator";
import { BlurScope, BlurTarget } from "@/src/components/BlurTarget";
import { TabHeader } from "@/src/components/molecules/TabHeader";
import { HeaderPill } from "@/src/components/molecules/HeaderPill";
import { NotificationDetailSheet } from "@/src/features/notifications/components/NotificationDetailSheet";
import { NotificationItem } from "@/src/features/notifications/components/NotificationItem";
import {
  Notification,
  useNotifications,
} from "@/src/features/notifications/hooks/useNotifications";
import { getNotificationRoute } from "@/src/features/notifications/utils/notificationRouting";
import { useTabBarHeight } from "@/src/hooks/useTabBarHeight";
import { useAuthGate } from "@/src/features/auth/context/AuthGateContext";
import { GuestGate } from "@/src/features/auth/components/GuestGate";
import { Theme } from "@/src/theme";
import { Ionicons } from "@expo/vector-icons";
import { useWorkOrderPage } from "@/src/features/staff/hooks/useWorkOrderPage";
import { useFocusEffect } from "expo-router";
import React, { useCallback, useMemo, useState } from "react";
import { isMissedCallPush } from "@/src/features/calls/services/callPage";
import { openOrderContact } from "@/src/features/calls/services/openOrderContact";
import { openPage } from "@/src/services/openPage";
import { SHEET_AFTER_PAGE_MS } from "@/src/services/openSheets";
import { groupNotificationsByDate } from "@/src/features/notifications/utils/groupNotificationsByDate";
import { DS } from "@/src/theme/ds";
import {
  SectionList,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { onPendingPushTap, takePendingPushTap } from "@/src/features/notifications/services/pendingPushTap";
import { t, useLanguage } from "@/src/i18n";
import { WorkHeader } from "@/src/features/staff/components/WorkHeader";
import { useMerchantMode } from "@/src/features/merchant/context/MerchantModeContext";
import { isMerchantNotification } from "@/src/features/notifications/utils/notificationAudience";
import { isChatPush, openChatPage } from "@/src/features/chat/services/chatNotifications";

export default function NotificationsScreen() {
  const i18nLang = useLanguage();
  const {
    notifications: allNotifications,
    loading,
    refresh,
    markAsRead,
    isRead: isReadFlag,
  } = useNotifications();
  const tabBarHeight = useTabBarHeight();
  const insets = useSafeAreaInsets();
  const { isSignedIn } = useAuthGate();
  const HEADER_HEIGHT = 70 + insets.top;

  // For testing: force loader to persist
  const [forceLoading, setForceLoading] = useState(false);
  const [selectedNotif, setSelectedNotif] = useState<Notification | null>(null);
  const [detailVisible, setDetailVisible] = useState(false);

  // Mode marchand : notifications marchand seules. Mode client : toutes (une
  // notification marchand ouverte depuis le mode client bascule en marchand).
  const { isMerchantMode, isWorkMode, setMerchantMode } = useMerchantMode();
  const { workRoute } = useWorkOrderPage();
  const notifications = useMemo(
    () => (isMerchantMode ? allNotifications.filter(isMerchantNotification) : allNotifications),
    [allNotifications, isMerchantMode],
  );
  const unreadCount = notifications.filter((n) => !isReadFlag(n)).length;
  const sections = useMemo(
    () => groupNotificationsByDate(notifications),
    [notifications, i18nLang],
  );

  // Push touchée : mini sheet de récap de cette notification. Page à l'écran seulement, et une
  // fois en place : une fiche ouverte pendant un changement de page est refusée par iOS.
  useFocusEffect(
    useCallback(() => {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const open = () => {
        clearTimeout(timer);
        timer = setTimeout(() => {
          const n = takePendingPushTap();
          if (!n) return;
          if (isMerchantNotification(n)) setMerchantMode(true);
          setSelectedNotif(n);
          setDetailVisible(true);
        }, SHEET_AFTER_PAGE_MS);
      };
      open();
      const off = onPendingPushTap(open);
      return () => {
        clearTimeout(timer);
        off();
      };
    }, [setMerchantMode]),
  );

  const handleNotifPress = (notif: Notification) => {
    if (!isReadFlag(notif)) {
      markAsRead(notif.id, notif.idGroup);
    }
    // Message : la discussion elle-même, un récap n'apprendrait rien de plus.
    if (isChatPush(notif)) {
      openChatPage(notif);
      return;
    }
    // Appel manqué : la fiche de la commande, onglet « Contact », prête à rappeler.
    if (isMissedCallPush(notif)) {
      openOrderContact(notif.orderId);
      return;
    }
    setSelectedNotif(notif);
    setDetailVisible(true);
  };

  const handleNotifAction = (notif: Notification) => {
    // Deja en mode boutique : ne pas quitter le poste ouvert.
    if (isMerchantNotification(notif) && !isMerchantMode) setMerchantMode(true);
    openPage(workRoute(getNotificationRoute(notif), notif.orderId));
  };

  const markAllAsRead = () => {
    notifications
      .filter((n) => !isReadFlag(n))
      .forEach((n) => markAsRead(n.id, n.idGroup));
  };

  // Invité : les notifications sont liées au compte → on demande la connexion.
  if (!isSignedIn) {
    return (
      <GuestGate
        icon="notifications-outline"
        title={t("Vos notifications")}
        subtitle={t("Connectez-vous pour suivre l'état de vos commandes et recevoir des alertes.")}
      >
        {null}
      </GuestGate>
    );
  }

  if ((loading && notifications.length === 0) || forceLoading) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={Theme.colors.primary} />
          <Text style={styles.loadingText}>
            {t("Chargement des notifications...")}
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <BlurScope>
      {/* Header (mode travail : meme header que les autres onglets). */}
      {isWorkMode ? (
        <TabHeader><WorkHeader /></TabHeader>
      ) : (
      <TabHeader
        title="Notifications"
        subtitle={
          unreadCount > 0
            ? t("{{a}} non lue{{b}}", { a: unreadCount, b: unreadCount > 1 ? "s" : "" })
            : undefined
        }
        right={
          unreadCount > 0 ? (
            <HeaderPill
              label={t("Tout marquer lu")}
              icon="checkmark-done-outline"
              onPress={markAllAsRead}
            />
          ) : null
        }
      />
      )}

      {/* Cible du flou du header (Android). */}
      <BlurTarget style={styles.blurTarget}>
      <SectionList
        sections={sections}
        stickySectionHeadersEnabled={false}
        renderSectionHeader={({ section }) => (
          <Text style={styles.sectionHeader}>{section.title}</Text>
        )}
        renderItem={({ item }) => (
          <NotificationItem notification={item} onPress={handleNotifPress} />
        )}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[
          styles.listContent,
          { paddingTop: HEADER_HEIGHT, paddingBottom: tabBarHeight + 8 },
        ]}
        progressViewOffset={HEADER_HEIGHT}
        refreshing={loading}
        onRefresh={refresh}
        ListEmptyComponent={
          !loading ? (
            <View style={styles.centered}>
              <Ionicons
                name="notifications-off-outline"
                size={60}
                color={Theme.colors.gray[300]}
              />
              <Text style={styles.emptyTitle}>{t("Aucune notification")}</Text>
              <Text style={styles.emptySubtitle}>
                {t("Vous serez notifié lors de nouvelles commandes et mises à jour")}
              </Text>
            </View>
          ) : null
        }
      />
      </BlurTarget>
      </BlurScope>

      <NotificationDetailSheet
        visible={detailVisible}
        notification={selectedNotif}
        onClose={() => setDetailVisible(false)}
        onAction={handleNotifAction}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  blurTarget: { flex: 1 },
  container: {
    flex: 1,
    backgroundColor: "#fff",
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  loadingText: {
    color: Theme.colors.gray[500],
    fontSize: 14,
  },
  listContent: {
    // paddingTop géré dynamiquement
  },
  // En-tête de jour (Aujourd'hui, Hier, …) au-dessus de chaque groupe.
  sectionHeader: {
    fontSize: 13,
    fontWeight: "700",
    color: DS.muted,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 6,
    backgroundColor: DS.bg,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: Theme.colors.gray[500],
  },
  emptySubtitle: {
    fontSize: 13,
    color: Theme.colors.gray[400],
    textAlign: "center",
    lineHeight: 20,
  },
});

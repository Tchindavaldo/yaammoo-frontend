"use no memo"; // langue a chaud : le React Compiler figerait les textes t() (cf. architecture/i18n.md)
import { GlobalToastHost } from "@/src/components/GlobalToastHost";
import React, { useEffect, useRef } from 'react';
import { Animated, Linking, Modal, View, Text, StyleSheet, Pressable } from 'react-native';
import { Image } from 'expo-image';
import { useSheetAnimation } from '@/src/hooks/useSheetAnimation';
import { useSheetToClose } from '@/src/services/openSheets';
// Safe-area basse : source unique (R19), cf. blur-safe-area.md §4.
import { useSheetSafeInsets as useSafeAreaInsets } from '@/src/hooks/usePageBottomInset';
import { SafeAreaDebugBand } from '@/src/components/SafeAreaDebugBand';
import { DS, Theme } from '../../../theme';
import { Notification } from '../context/NotificationContext';
import { showToast } from "@/src/services/globalToast";
import { t, useLanguage } from "@/src/i18n";

interface Props {
  visible: boolean;
  notification: Notification | null;
  onClose: () => void;
  /** Bouton de la sheet, appelé une fois celle-ci retirée de l'écran. */
  onAction: (notification: Notification) => void;
}

/** Groupe capturant : `split` garde les liens dans le resultat. */
const LINK = /(https:\/\/\S+)/;

const openLink = (url: string) =>
  Linking.openURL(url).catch(() => showToast(t("Impossible d'ouvrir le lien."), "error"));

const formatDate =(iso?: string) => {
  if (!iso) return '';
  const d = new Date(iso);
  const diffMin = Math.floor((Date.now() - d.getTime()) / 60000);
  if (diffMin < 1) return t("À l'instant");
  if (diffMin < 60) return t("il y a {{a}} min", { a: diffMin });
  const diffH = Math.floor(diffMin / 60);
  if (diffH < 24) return t("il y a {{a}} h", { a: diffH });
  return d.toLocaleDateString();
};

export const NotificationDetailSheet: React.FC<Props> = ({ visible, notification, onClose, onAction }) => {
  useLanguage();
  const insets = useSafeAreaInsets();
  const { mounted, backdropStyle, sheetStyle, onSheetLayout } = useSheetAnimation(visible);
  useSheetToClose(visible, onClose);

  // La page suivante ouvre sa propre fiche : iOS la refuserait pendant la fermeture de celle-ci.
  const afterClose = useRef<(() => void) | null>(null);
  useEffect(() => {
    if (mounted) return;
    const next = afterClose.current;
    afterClose.current = null;
    next?.();
  }, [mounted]);

  // ⚠️ Fermée = DÉMONTÉE. Une Modal gardée avec `visible={false}` attend la fin de sa fermeture
  // côté iOS ; si elle ne vient pas, il reste une vue invisible plein écran : la page est bloquée.
  if (!notification || !mounted) return null;
  const title = notification.title || notification.titre || 'Notification';
  const message = notification.body || notification.message || '';
  const hasOrderAction = !!(notification.orderId || ['order_new','order_status','order_cancel_by_user','order_cancel_by_merchant','order_rank_top','order_delivering'].includes(notification.type || ''));
  // Annonce de boutique : le chip ouvre la page Recherche sur cette boutique.
  const hasShopAction =
    notification.type === 'boutique_broadcast' && !!(notification.shopId || notification.shopName);

  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose}>
      <View style={StyleSheet.absoluteFill}>
        <Animated.View style={[styles.backdrop, backdropStyle]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        </Animated.View>
        <Animated.View
          // Contenu pose sur la bande safe-area, sans marge en plus (R19).
          style={[styles.sheet, { paddingBottom: insets.bottom }, sheetStyle]}
          onLayout={onSheetLayout}
        >
          <View style={styles.handle} />
          <View style={styles.topRow}>
            <View style={styles.topLeft}>
              <Text style={styles.date}>{formatDate(notification.createdAt)}</Text>
              <Text style={styles.title}>{title}</Text>
            </View>
            {(hasOrderAction || hasShopAction) && (
              <Pressable
                style={styles.chip}
                onPress={() => {
                  afterClose.current = () => onAction(notification);
                  onClose();
                }}
              >
                <Text style={styles.chipText}>
                  {hasShopAction ? t("Voir la boutique") : t("Voir la commande")}
                </Text>
              </Pressable>
            )}
          </View>
          {!!message && (
            <Text style={styles.message} selectable>
              {/* Bonus (Netflix) : lien touchable. Jamais pour un texte ecrit par une boutique. */}
              {notification.type === 'Bonus' ? message.split(LINK).map((part, i) =>
                part.startsWith('https://') ? (
                  <Text key={i} style={styles.link} onPress={() => openLink(part)}>{part}</Text>
                ) : part,
              ) : message}
            </Text>
          )}
          {!!notification.imageUrl && (
            <Image
              source={{ uri: notification.imageUrl }}
              style={styles.image}
              contentFit="cover"
              transition={150}
            />
          )}
          <SafeAreaDebugBand />
        </Animated.View>
      </View>
      {/* Toast global au premier plan (Android). */}
      <GlobalToastHost modal />
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: DS.inkGlass,
  },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: DS.bg,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 24,
    paddingTop: 10,
    paddingBottom: 32,
  },
  handle: {
    alignSelf: 'center',
    width: 36, height: 4, borderRadius: 2,
    backgroundColor: Theme.colors.gray[200],
    marginBottom: 20,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 12,
  },
  topLeft: { flex: 1 },
  date: {
    fontSize: 12,
    color: Theme.colors.gray[400],
    marginBottom: 6,
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
    color: Theme.colors.dark,
  },
  message: {
    fontSize: 15,
    lineHeight: 22,
    color: Theme.colors.gray[700],
    marginBottom: 8,
  },
  link: {
    color: DS.accent,
    textDecorationLine: 'underline',
  },
  image: {
    width: '100%',
    aspectRatio: 16 / 10,
    borderRadius: 16,
    marginTop: 8,
    backgroundColor: Theme.colors.gray[100],
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: Theme.colors.primary + '15',
    marginTop: 18,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: Theme.colors.primary,
  },
});

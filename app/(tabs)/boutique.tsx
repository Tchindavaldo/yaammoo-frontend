"use no memo"; // langue a chaud : le React Compiler figerait les textes t() (cf. architecture/i18n.md)
import { useMerchantMode } from "@/src/features/merchant/context/MerchantModeContext";
import React, { useState, useMemo, useEffect } from 'react';
import { useLocalSearchParams } from 'expo-router';
import {
  View,
  Text,
  StyleSheet as RNStyleSheet
} from 'react-native';
import { useAuth } from '@/src/features/auth/context/AuthContext';
import { useAuthGate } from '@/src/features/auth/context/AuthGateContext';
import { GuestGate } from '@/src/features/auth/components/GuestGate';
import { useMerchant } from '@/src/features/merchant/hooks/useMerchant';
import { Theme } from '@/src/theme';
import { TabHeader } from '@/src/components/molecules/TabHeader';
import { BlurScope, BlurTarget } from '@/src/components/BlurTarget';
import { HeaderPill } from '@/src/components/molecules/HeaderPill';
import { OrderManagePanel } from '@/src/features/merchant/components/OrderManagePanel';
import { NoBoutiquePanel } from '@/src/features/merchant/components/NoBoutiquePanel';
import { ActivityIndicator } from '@/src/components/CustomActivityIndicator';
import { Toast } from '@/src/components/Toast';
import { t, dateLocale, useLanguage } from "@/src/i18n";

// La page boutique = COMMANDES uniquement. Menu et Portefeuille sont gérés
// depuis Settings (modals). Les statuts se changent via les chips du panel.
export default function BoutiqueScreen() {
  const i18nLang = useLanguage();
  const { userData, loading: authLoading } = useAuth();
  const { fastFoodId: activeFastFoodId } = useMerchantMode();
  const { isSignedIn } = useAuthGate();
  const { orders, loading: merchantLoading, refresh, updateStatus, delegateOrder, ensureLoaded } = useMerchant();

  // Les donnees marchand ne se chargent plus au boot : c'est cette page qui les
  // demande, a son ouverture.
  useEffect(() => {
    ensureLoaded();
  }, [ensureLoaded]);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);
  const [headerHeight, setHeaderHeight] = useState(70);

  // État date remonté ici : le panel filtre, et le sous-titre du header indique
  // le jour affiché (le CHOIX de date passe par le bottom sheet de filtres).
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  // Ouverture depuis la pastille « X commandes futures » de l'accueil : jour à afficher.
  const { date: dateParam } = useLocalSearchParams<{ date?: string }>();
  useEffect(() => {
    if (typeof dateParam === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dateParam)) setSelectedDate(dateParam);
  }, [dateParam]);

  // Onglet de statut actif + nb de commandes affichées, pour la pilule du header.
  const [statusInfo, setStatusInfo] = useState<{ label: string; count: number; amount: number }>(
    { label: t("En Attente"), count: 0, amount: 0 },
  );

  const todayISO = new Date().toISOString().substring(0, 10);

  const selectedDateLabel = useMemo(() => {
    const iso = selectedDate ?? todayISO;
    if (iso === todayISO) return t("Aujourd'hui");
    return new Date(iso).toLocaleDateString(dateLocale(), {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }, [selectedDate, todayISO, i18nLang]);

  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'info') => {
    setToast({ message, type });
  };

  // Echec : le contexte marchand affiche lui-meme la raison (toast global).
  const handleUpdateStatus = async (id: string, status: string) => {
    const ok = await updateStatus(id, status);
    if (!ok) return;
    if (status === 'delivering') showToast(t("Livraison lancée"), 'success');
    else if (status === 'processing') showToast(t("Commande acceptée"), 'success');
    else if (status === 'finished') showToast(t("Commande terminée"), 'success');
  };

  const loading = authLoading || merchantLoading;

  // Invité : la boutique est liée au compte → on demande la connexion (comme
  // les autres tabs) au lieu d'afficher l'écran « Créer votre boutique ».
  if (!isSignedIn) {
    return (
      <GuestGate
        icon="storefront-outline"
        title={t("Votre boutique")}
        subtitle={t("Connectez-vous pour créer et gérer votre boutique marchand.")}
      >
        {null}
      </GuestGate>
    );
  }

  if (!activeFastFoodId && !loading) {
    return (
     <View style={{ flex: 1, backgroundColor: 'white' }}>
        <NoBoutiquePanel />
     </View>
    );
  }

  const renderContent = () => {
    if (loading && orders.length === 0) {
      return (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={Theme.colors.primary} />
          <Text style={styles.loadingText}>{t("Chargement de votre boutique...")}</Text>
        </View>
      );
    }

    return (
      <OrderManagePanel
        orders={orders}
        loading={loading}
        onRefresh={refresh}
        onUpdateStatus={handleUpdateStatus}
        onDelegate={delegateOrder}
        selectedDate={selectedDate}
        onSelectDate={setSelectedDate}
        onStatusChange={setStatusInfo}
        topOffset={headerHeight}
      />
    );
  };

  return (
    <View style={styles.container}>
      <BlurScope>
      <TabHeader
        title={t("Boutique")}
        subtitle={selectedDateLabel}
        right={
          <HeaderPill
            label={`${statusInfo.count} cmd ${statusInfo.label.toLowerCase()}`}
          />
        }
        onHeightChange={setHeaderHeight}
      />

      {/* Le contenu s'étend SOUS le header (blur). Le panel applique topOffset.
          Cible du flou du header (Android). */}
      <BlurTarget style={{ flex: 1 }}>
        {renderContent()}
      </BlurTarget>
      </BlurScope>

      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onHide={() => setToast(null)}
        />
      )}
    </View>
  );
}

const styles = RNStyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    color: Theme.colors.gray[500],
    fontSize: 14,
  },
});

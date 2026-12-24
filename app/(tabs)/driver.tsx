"use no memo"; // langue a chaud : le React Compiler figerait les textes t() (cf. architecture/i18n.md)
import React, { useState, useMemo } from "react";
import { View, Text, StyleSheet as RNStyleSheet } from "react-native";
import { useFocusEffect } from "expo-router";
import { showUnread } from "@/src/features/chat/services/unreadWatch";
import { useAuth } from "@/src/features/auth/context/AuthContext";
import { useAuthGate } from "@/src/features/auth/context/AuthGateContext";
import { GuestGate } from "@/src/features/auth/components/GuestGate";
import { useDriver } from "@/src/features/driver/hooks/useDriver";
import { Theme } from "@/src/theme";
import { TabHeader } from "@/src/components/molecules/TabHeader";
import { BlurScope, BlurTarget } from "@/src/components/BlurTarget";
import { DatePill } from "@/src/components/molecules/DatePill";
import {
  DriverOrderPanel,
  DateOption,
} from "@/src/features/driver/components/DriverOrderPanel";
import { ActivityIndicator } from "@/src/components/CustomActivityIndicator";
import { Toast } from "@/src/components/Toast";
import { t, dateLocale, useLanguage } from "@/src/i18n";

// Page LIVREUR = commandes déléguées uniquement (lancer / terminer / détails).
export default function DriverScreen() {
  const i18nLang = useLanguage();
  const { userData, loading: authLoading } = useAuth();
  const { isSignedIn } = useAuthGate();
  const { orders, loading: driverLoading, refresh, updateStatus } = useDriver();
  const [toast, setToast] = useState<{
    message: string;
    type: "success" | "error" | "info";
  } | null>(null);
  const [headerHeight, setHeaderHeight] = useState(70);
  useFocusEffect(showUnread);

  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [dateOptions, setDateOptions] = useState<DateOption[]>([]);

  const todayISO = new Date().toISOString().substring(0, 10);

  const selectedDateLabel = useMemo(() => {
    const iso = selectedDate ?? todayISO;
    if (iso === todayISO) return t("Aujourd'hui");
    return new Date(iso).toLocaleDateString(dateLocale(), {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  }, [selectedDate, todayISO, i18nLang]);

  const showToast = (
    message: string,
    type: "success" | "error" | "info" = "info",
  ) => setToast({ message, type });

  // Echec : le contexte livreur affiche lui-meme la raison (toast global).
  const handleUpdateStatus = async (id: string, status: string) => {
    const ok = await updateStatus(id, status);
    if (!ok) return;
    if (status === "delivering") showToast(t("Livraison lancée"), "success");
    else if (status === "delivered") showToast(t("Livraison terminée"), "success");
  };

  const loading = authLoading || driverLoading;

  if (!isSignedIn) {
    return (
      <GuestGate
        icon="bicycle-outline"
        title={t("Mes livraisons")}
        subtitle={t("Connectez-vous pour accéder à vos commandes déléguées.")}
      >
        {null}
      </GuestGate>
    );
  }

  const renderContent = () => {
    if (loading && orders.length === 0) {
      return (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={Theme.colors.primary} />
          <Text style={styles.loadingText}>{t("Chargement de vos livraisons...")}</Text>
        </View>
      );
    }

    return (
      <DriverOrderPanel
        orders={orders}
        loading={loading}
        onRefresh={refresh}
        onUpdateStatus={handleUpdateStatus}
        selectedDate={selectedDate}
        onSelectDate={setSelectedDate}
        onDatesChange={setDateOptions}
        topOffset={headerHeight}
      />
    );
  };

  return (
    <View style={styles.container}>
      <BlurScope>
      <TabHeader
        title={t("Livraisons")}
        subtitle={selectedDateLabel}
        right={
          <DatePill
            options={dateOptions}
            selected={selectedDate}
            todayISO={todayISO}
            onSelect={setSelectedDate}
          />
        }
        onHeightChange={setHeaderHeight}
      />

      {/* Cible du flou du header (Android). */}
      <BlurTarget style={{ flex: 1 }}>{renderContent()}</BlurTarget>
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
});

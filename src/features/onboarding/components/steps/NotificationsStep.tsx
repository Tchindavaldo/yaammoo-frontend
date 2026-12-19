"use no memo"; // langue a chaud : le React Compiler figerait les textes t() (cf. architecture/i18n.md)
// Etape « Notifications » : explique ce que l'utilisateur recevra, puis
// « Continuer » ouvre la popup systeme (mode `ask`). Refusee definitivement
// (mode `settings`) : « Ouvrir les reglages », et l'etape se valide d'elle-meme
// au retour si la permission a ete activee. Elle revient a chaque ouverture de
// l'app tant que la permission n'est pas accordee. Le jeton push ne peut etre
// enregistre qu'avec un compte : `app/_layout` s'en charge des que la
// permission est accordee (`onNotificationPermissionGranted`).
import React, { useState } from "react";
import {
  notifyNotificationPermissionGranted,
  refreshNotificationPermission,
  requestNotificationPermission,
} from "@/src/features/notifications/services/notificationPermission";
import { t, useLanguage } from "@/src/i18n";
import { usePermissionFromSettings } from "../../hooks/usePermissionFromSettings";
import { OnboardingHero } from "../OnboardingHero";
import {
  OnboardingInfoCard,
  OnboardingInfoRow,
  OnboardingNote,
  OnboardingPrimaryButton,
  OnboardingSecondaryButton,
  OnboardingStepFrame,
} from "../OnboardingStepFrame";
import { StepProps } from "./stepProps";

export function NotificationsStep({ heroHeight, onNext, mode, canSkip }: StepProps) {
  useLanguage();
  const [busy, setBusy] = useState(false);
  const fromSettings = mode === "settings";
  const openSettings = usePermissionFromSettings(
    refreshNotificationPermission,
    onNext,
    fromSettings,
  );

  const enable = async () => {
    setBusy(true);
    try {
      if ((await requestNotificationPermission()) === "granted") {
        notifyNotificationPermissionGranted();
      }
    } catch (error) {
      console.warn("Permission notifications impossible:", error);
    }
    onNext();
  };

  return (
    <OnboardingStepFrame
      hero={
        <OnboardingHero
          height={heroHeight}
          icon="notifications"
          badge="dot"
          chips={[
            { icon: "checkmark-circle", label: t("Commande acceptée"), caption: t("À l'instant") },
            { icon: "bicycle", label: t("Le livreur arrive"), caption: t("Dans 5 min") },
          ]}
        />
      }
      kicker={t("Notifications")}
      title={fromSettings ? t("Activez les notifications") : t("Suivez vos commandes en direct")}
      body={
        fromSettings
          ? t("Elles sont désactivées pour Yaammoo. Activez-les dans les réglages du téléphone pour suivre vos commandes en direct.")
          : t("Recevez une alerte à chaque étape de votre commande, même quand l'application est fermée.")
      }
      footer={
        <>
          <OnboardingPrimaryButton
            label={fromSettings ? t("Ouvrir les réglages") : t("Continuer")}
            onPress={fromSettings ? openSettings : enable}
            busy={busy}
          />
          {(fromSettings || canSkip) && (
            <OnboardingSecondaryButton label={t("Plus tard")} onPress={onNext} disabled={busy} />
          )}
        </>
      }
    >
      <OnboardingInfoCard>
        <OnboardingInfoRow
          icon="receipt-outline"
          text={t("Commande acceptée, prête, en route : vous savez toujours où elle en est.")}
        />
        <OnboardingInfoRow
          icon="chatbubble-ellipses-outline"
          text={t("Messages de la boutique, du livreur et de notre support.")}
        />
        <OnboardingInfoRow
          icon="pricetag-outline"
          text={t("Offres et nouveautés des boutiques près de chez vous.")}
        />
      </OnboardingInfoCard>
      {!fromSettings && (
        <OnboardingNote text={t("Vous pourrez changer ce choix à tout moment dans les réglages du téléphone.")} />
      )}
    </OnboardingStepFrame>
  );
}

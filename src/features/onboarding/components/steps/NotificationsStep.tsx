"use no memo"; // langue a chaud : le React Compiler figerait les textes t() (cf. architecture/i18n.md)
// Etape « Notifications » : explique ce que l'utilisateur recevra, puis
// « Continuer » ouvre la popup systeme. Le jeton push ne peut etre enregistre
// qu'avec un compte : la connexion le synchronise ensuite (useNotificationSetup).
import React, { useState } from "react";
import { requestNotificationPermission } from "@/src/features/notifications/services/notificationPermission";
import { t, useLanguage } from "@/src/i18n";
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

export function NotificationsStep({ heroHeight, onNext, canSkip }: StepProps) {
  useLanguage();
  const [busy, setBusy] = useState(false);

  const enable = async () => {
    setBusy(true);
    try {
      await requestNotificationPermission();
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
      title={t("Suivez vos commandes en direct")}
      body={t("Recevez une alerte à chaque étape de votre commande, même quand l'application est fermée.")}
      footer={
        <>
          <OnboardingPrimaryButton label={t("Continuer")} onPress={enable} busy={busy} />
          {canSkip && (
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
      <OnboardingNote text={t("Vous pourrez changer ce choix à tout moment dans les réglages du téléphone.")} />
    </OnboardingStepFrame>
  );
}

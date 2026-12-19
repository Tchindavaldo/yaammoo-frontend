"use no memo"; // langue a chaud : le React Compiler figerait les textes t() (cf. architecture/i18n.md)
// Etape « Localisation » : c'est la divulgation exigee par Google Play
// (quelle donnee, pourquoi, avec qui), suivie de la popup systeme
// « Pendant l'utilisation » (mode `ask`). Refusee definitivement (mode
// `settings`) : « Ouvrir les reglages », et l'etape se valide d'elle-meme au
// retour si la permission a ete activee. Elle revient a chaque ouverture de
// l'app tant que la permission n'est pas accordee. La position n'est envoyee au
// backend qu'avec un compte (`useUserLocationSync`, `POST /user/location`).
// Le suivi continu (« Toujours ») n'est JAMAIS demande ici : seulement au
// lancement d'une course par un livreur (`confirmDeliveryLocation`).
import React, { useState } from "react";
import {
  refreshForegroundLocation,
  requestForegroundLocation,
} from "@/src/features/location/services/locationPermission";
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

export function LocationStep({ heroHeight, onNext, mode, canSkip }: StepProps) {
  useLanguage();
  const [busy, setBusy] = useState(false);
  const fromSettings = mode === "settings";
  const openSettings = usePermissionFromSettings(
    refreshForegroundLocation,
    onNext,
    fromSettings,
  );

  const enable = async () => {
    setBusy(true);
    try {
      // Cette etape tient lieu d'ecran de divulgation : popup directe.
      await requestForegroundLocation("nearby", { disclosed: true });
    } catch (error) {
      console.warn("Permission localisation impossible:", error);
    }
    onNext();
  };

  return (
    <OnboardingStepFrame
      hero={
        <OnboardingHero
          height={heroHeight}
          icon="location"
          chips={[
            { icon: "storefront", label: t("Boutiques proches"), caption: t("Autour de vous") },
            { icon: "navigate", label: t("1,2 km"), caption: t("Distance estimée") },
          ]}
        />
      }
      kicker={t("Localisation")}
      title={fromSettings ? t("Activez la localisation") : t("Les bonnes adresses autour de vous")}
      body={
        fromSettings
          ? t("Elle est désactivée pour Yaammoo. Activez-la dans les réglages du téléphone pour voir les boutiques proches et remplir votre adresse.")
          : t("Yaammoo collecte la position de votre téléphone lorsque vous utilisez l'application.")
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
          icon="storefront-outline"
          text={t("Pour afficher les boutiques proches, leur distance et les offres de votre ville.")}
        />
        <OnboardingInfoRow
          icon="bicycle-outline"
          text={t("Pour remplir votre adresse de livraison : elle est transmise à la boutique et au livreur de votre commande.")}
        />
        <OnboardingInfoRow
          icon="shield-checkmark-outline"
          text={t("Elle est enregistrée sur nos serveurs et n'est pas collectée quand l'application est fermée.")}
        />
      </OnboardingInfoCard>
      {!fromSettings && (
        <OnboardingNote text={t("Vous pourrez changer ce choix à tout moment dans les réglages du téléphone.")} />
      )}
    </OnboardingStepFrame>
  );
}

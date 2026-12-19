"use no memo"; // langue a chaud : le React Compiler figerait les textes t() (cf. architecture/i18n.md)
// Etape « Localisation » : c'est la divulgation exigee par Google Play
// (quelle donnee, pourquoi, avec qui), suivie de la popup systeme
// « Pendant l'utilisation ». La position n'est envoyee au backend qu'apres la
// connexion (`useUserLocationSync`, `POST /user/location`).
// Le suivi continu (« Toujours ») n'est JAMAIS demande ici : seulement au
// lancement d'une course par un livreur (`confirmDeliveryLocation`).
import React, { useState } from "react";
import {
  markNearbyLocationAsked,
  requestForegroundLocation,
} from "@/src/features/location/services/locationPermission";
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

export function LocationStep({ heroHeight, onNext, canSkip }: StepProps) {
  useLanguage();
  const [busy, setBusy] = useState(false);

  const enable = async () => {
    setBusy(true);
    // Proposee ici une fois pour toutes : la connexion ne la redemande pas.
    await markNearbyLocationAsked();
    try {
      // Cette etape tient lieu d'ecran de divulgation : popup directe.
      await requestForegroundLocation("nearby", { disclosed: true });
    } catch (error) {
      console.warn("Permission localisation impossible:", error);
    }
    onNext();
  };

  const later = async () => {
    await markNearbyLocationAsked();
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
      title={t("Les bonnes adresses autour de vous")}
      body={t("Yaammoo collecte la position de votre téléphone lorsque vous utilisez l'application.")}
      footer={
        <>
          <OnboardingPrimaryButton label={t("Continuer")} onPress={enable} busy={busy} />
          {canSkip && (
            <OnboardingSecondaryButton label={t("Plus tard")} onPress={later} disabled={busy} />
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
      <OnboardingNote text={t("Vous pourrez changer ce choix à tout moment dans les réglages du téléphone.")} />
    </OnboardingStepFrame>
  );
}

import { getForegroundLocationMode } from "@/src/features/location/services/locationPermission";
import { getNotificationPermissionMode } from "@/src/features/notifications/services/notificationPermission";
import { getLocalLegalVersion } from "./onboardingStorage";

/**
 * Etapes de l'onboarding, dans l'ordre : notifications, localisation, puis
 * conditions EN DERNIER (leur texte, charge des la premiere etape par
 * `legalDocumentPrefetch`, a le temps d'arriver pendant les deux autres).
 * Aucune donnee n'est envoyee au backend avant la connexion, donc avant
 * l'acceptation.
 *
 * Recalculees a CHAQUE ouverture de l'app : toute autorisation non accordee
 * fait revenir son etape (jamais un rappel sur le home).
 * - `ask`      : l'OS peut encore afficher sa popup, le bouton l'ouvre ;
 * - `settings` : refusee definitivement, le bouton ouvre les reglages du
 *                telephone (popup systeme impossible).
 * Les conditions ne concernent qu'un visiteur non connecte qui ne les a jamais
 * acceptees sur cet appareil : un compte connecte passe par `LegalContext`.
 *
 * Camera, micro, photos et Face ID restent demandes dans leur contexte
 * (scanner, note vocale, image de menu, portefeuille) : hors onboarding.
 */
export type OnboardingStepId = "legal" | "notifications" | "location";
export type OnboardingStepMode = "ask" | "settings";
export type OnboardingStep = { id: OnboardingStepId; mode: OnboardingStepMode };

/** Ce que l'appareil sait sans attendre la session (lu des le demarrage). */
export type DeviceOnboardingState = {
  legalAccepted: boolean;
  notifications: OnboardingStepMode | null;
  location: OnboardingStepMode | null;
};

export const readDeviceOnboardingState =
  async (): Promise<DeviceOnboardingState> => {
    const [legalVersion, notifications, location] = await Promise.all([
      getLocalLegalVersion(),
      getNotificationPermissionMode(),
      getForegroundLocationMode(),
    ]);
    return { legalAccepted: legalVersion !== null, notifications, location };
  };

/** Etapes a afficher, une fois la session connue. */
export const buildOnboardingSteps = (
  device: DeviceOnboardingState,
  signedIn: boolean,
): OnboardingStep[] => {
  const steps: OnboardingStep[] = [];
  if (device.notifications) steps.push({ id: "notifications", mode: device.notifications });
  if (device.location) steps.push({ id: "location", mode: device.location });
  if (!signedIn && !device.legalAccepted) steps.push({ id: "legal", mode: "ask" });
  return steps;
};

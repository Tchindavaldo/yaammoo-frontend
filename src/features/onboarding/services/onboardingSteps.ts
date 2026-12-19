import { canAskForegroundLocation } from "@/src/features/location/services/locationPermission";
import { canAskNotificationPermission } from "@/src/features/notifications/services/notificationPermission";

/**
 * Etapes de l'onboarding, dans l'ordre : conditions d'abord (avant toute
 * collecte), puis notifications, puis localisation.
 *
 * Une etape d'autorisation n'apparait que si l'OS peut encore afficher sa
 * popup : deja accordee (Android < 13 pour les notifications) ou refusee
 * definitivement, elle n'aurait rien a demander. Les conditions sont toujours
 * proposees (rien n'est connu avant la connexion).
 *
 * Camera, micro, photos et Face ID restent demandes dans leur contexte
 * (scanner, note vocale, image de menu, portefeuille) : hors onboarding.
 */
export type OnboardingStepId = "legal" | "notifications" | "location";

export const resolveOnboardingSteps = async (): Promise<OnboardingStepId[]> => {
  const [notifications, location] = await Promise.all([
    canAskNotificationPermission(),
    canAskForegroundLocation(),
  ]);
  const steps: OnboardingStepId[] = ["legal"];
  if (notifications) steps.push("notifications");
  if (location) steps.push("location");
  return steps;
};

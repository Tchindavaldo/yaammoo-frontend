import AsyncStorage from "@react-native-async-storage/async-storage";

/**
 * Memoire de l'onboarding.
 *
 * - Par OUVERTURE de l'app (variable de module, remise a zero a chaque
 *   lancement a froid) : la porte ne decide qu'une fois. Un retour au premier
 *   plan, une deconnexion ou une connexion ne la refont pas.
 * - Sur l'APPAREIL (AsyncStorage) : conditions acceptees par un visiteur non
 *   connecte. Elles ne lui sont plus redemandees ; un compte connecte, lui,
 *   passe par `LegalContext` (statut en base).
 */

let handledThisLaunch = false;

/** La porte a deja tranche pendant cette ouverture de l'app. */
export const onboardingHandledThisLaunch = () => handledThisLaunch;

/** A appeler quand la porte a tranche (rien a demander, ou parcours fini). */
export const markOnboardingHandled = () => {
  handledThisLaunch = true;
};

const LEGAL_KEY = "onboarding_legal_version";

/** Version des conditions acceptee sur cet appareil (null = jamais). */
export const getLocalLegalVersion = async (): Promise<number | null> => {
  try {
    const value = Number(await AsyncStorage.getItem(LEGAL_KEY));
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
};

export const setLocalLegalVersion = (version: number) =>
  AsyncStorage.setItem(LEGAL_KEY, String(version)).catch(() => {});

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

/** Conditions deja acceptees sur cet appareil (par un visiteur). */
export const hasLocalLegalAcceptance = async (): Promise<boolean> => {
  try {
    return !!(await AsyncStorage.getItem(LEGAL_KEY));
  } catch {
    return false;
  }
};

/**
 * @param version version acceptee, ou null si le texte n'avait pas pu etre
 *   charge (l'acceptation vaut alors pour la version en vigueur).
 */
export const setLocalLegalAcceptance = (version: number | null) =>
  AsyncStorage.setItem(LEGAL_KEY, String(version ?? "unknown")).catch(() => {});

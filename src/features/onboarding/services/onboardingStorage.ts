import AsyncStorage from "@react-native-async-storage/async-storage";

/**
 * Etat de l'onboarding sur CET appareil (AsyncStorage, hors contexte : lu une
 * fois par la porte d'onboarding et par la connexion, jamais en temps reel).
 *
 * - `flow`   : l'utilisateur a parcouru les etapes (conditions, notifications,
 *              localisation). La connexion ne redemande alors AUCUNE
 *              autorisation : elle ne fait que synchroniser les choix en base.
 * - `legacy` : deja connecte au moment ou l'onboarding est arrive (mise a jour
 *              de l'app) : jamais affiche, la connexion garde son ancien
 *              comportement (demandes eventuelles a la connexion).
 * - absent   : premier lancement, l'onboarding s'affiche avant l'accueil.
 */
export type OnboardingState = "flow" | "legacy";

const KEY = "onboarding_state";

/**
 * Copie en memoire apres la premiere lecture : a la deconnexion, l'accueil
 * se remonte et doit savoir tout de suite que l'onboarding est fait (sinon
 * le fond d'attente de la porte apparaitrait une frame par-dessus).
 * undefined = jamais lu dans cette session.
 */
let cached: OnboardingState | null | undefined;

/** Etat deja connu dans cette session, sans attendre le stockage. */
export const peekOnboardingState = () => cached;

export const getOnboardingState = async (): Promise<OnboardingState | null> => {
  try {
    const value = await AsyncStorage.getItem(KEY);
    cached = value === "flow" || value === "legacy" ? value : null;
  } catch {
    cached = null;
  }
  return cached;
};

export const setOnboardingState = (state: OnboardingState) => {
  cached = state;
  return AsyncStorage.setItem(KEY, state).catch(() => {});
};

/**
 * Vrai si les autorisations ont deja ete proposees par l'onboarding : la
 * connexion ne doit plus ouvrir de popup systeme (notifications, position).
 */
export const permissionsHandledByOnboarding = async () =>
  (await getOnboardingState()) === "flow";

import * as Location from "expo-location";
import { Platform } from "react-native";

/**
 * Permission de localisation « Pendant l'utilisation » : SEUL point d'entrée
 * de l'app (aucun appel direct à `requestForegroundPermissionsAsync` ailleurs).
 *
 * Android : la popup système est TOUJOURS précédée de l'écran de divulgation
 * (`LocationDisclosureModal`, monté une fois à la racine), exigé par Google
 * Play (« Obligation de divulgation bien visible et de consentement ») : quelle
 * donnée, pourquoi, avec qui elle est partagée, puis un choix explicite.
 * iOS : la popup système affiche déjà le texte d'usage d'`app.json` ; l'écran
 * n'y sert qu'au lancement d'une course (`confirmDeliveryLocation`).
 * Onboarding : l'étape « Localisation » EST la divulgation (option
 * `disclosed`) ; elle revient à chaque ouverture tant que la permission n'est
 * pas accordée. La connexion ne demande plus rien.
 *
 * Un émetteur minimal, sans état partagé.
 */

/** Contexte de la demande : choisit le texte de l'écran de divulgation. */
export type LocationPurpose =
  /** Client, étape d'onboarding : boutiques proches, offres de sa ville. */
  | "nearby"
  /** Client, bouton GPS de l'adresse de livraison (commande). */
  | "address"
  /** Marchand, position de la boutique (formulaire d'édition). */
  | "shop"
  /** Livreur, « Lancer » une course : position partagée au client. */
  | "delivery";

type Answer = (accepted: boolean) => void;
type Listener = (purpose: LocationPurpose, answer: Answer) => void;

let listener: Listener | null = null;
/** Écran déjà affiché : une 2e demande attend la même réponse. */
let pending: Promise<boolean> | null = null;

/** L'écran s'abonne à son montage. */
export const onLocationDisclosureRequest = (l: Listener) => {
  listener = l;
  return () => {
    if (listener === l) listener = null;
  };
};

/**
 * Affiche l'écran de divulgation et attend le choix.
 * @returns true = « Continuer » (la popup système suit), false = « Non merci ».
 *   Sans écran monté, true : la popup part comme avant.
 * Exporté pour le lancement d'une course (`confirmDeliveryLocation`), seul
 * cas où l'écran s'affiche aussi sur iOS.
 */
export const requestDisclosure = (purpose: LocationPurpose): Promise<boolean> => {
  if (pending) return pending;
  const current = listener;
  if (!current) return Promise.resolve(true);
  pending = new Promise<boolean>((resolve) => {
    let done = false;
    current(purpose, (accepted) => {
      if (done) return;
      done = true;
      pending = null;
      resolve(accepted);
    });
  });
  return pending;
};

type StatusListener = (status: Location.PermissionStatus) => void;
const statusListeners = new Set<StatusListener>();

/**
 * Prévenu après chaque demande (bandeau du home `useLocationAccess`, pilule du
 * header, envoi de la position par `useUserLocationSync`), quel que soit
 * l'écran qui l'a lancée.
 */
export const onForegroundLocationStatus = (l: StatusListener) => {
  statusListeners.add(l);
  return () => {
    statusListeners.delete(l);
  };
};

/** Prévient les abonnés d'un nouveau statut (après une demande). */
export const notifyForegroundLocationStatus = (
  status: Location.PermissionStatus,
) => statusListeners.forEach((l) => l(status));

type AskOptions = {
  /**
   * L'appelant a déjà affiché sa propre divulgation (étape « Localisation »
   * de l'onboarding) : la popup système part directement.
   */
  disclosed?: boolean;
};

const askForeground = async (
  purpose: LocationPurpose,
  { disclosed = false }: AskOptions,
): Promise<Location.PermissionStatus> => {
  const current = await Location.getForegroundPermissionsAsync();
  if (current.status === "granted" || !current.canAskAgain) {
    return current.status;
  }
  if (
    Platform.OS === "android" &&
    !disclosed &&
    !(await requestDisclosure(purpose))
  ) {
    return current.status;
  }
  return (await Location.requestForegroundPermissionsAsync()).status;
};

/**
 * Demande la permission si l'OS peut encore afficher sa popup, précédée sur
 * Android de l'écran de divulgation (sauf `disclosed`). Déjà accordée ou
 * refusée définitivement : aucun écran, statut renvoyé tel quel.
 */
export const requestForegroundLocation = async (
  purpose: LocationPurpose,
  options: AskOptions = {},
): Promise<Location.PermissionStatus> => {
  const status = await askForeground(purpose, options);
  notifyForegroundLocationStatus(status);
  return status;
};

/**
 * Ce qu'il reste a faire pour obtenir « Pendant l'utilisation » :
 * `null` = deja accordee (ou web, ou lecture impossible) ; `ask` = l'OS peut
 * encore afficher sa popup ; `settings` = refusee definitivement, seuls les
 * reglages du telephone peuvent la rendre.
 */
export const getForegroundLocationMode = async (): Promise<
  "ask" | "settings" | null
> => {
  if (Platform.OS === "web") return null;
  try {
    const { status, canAskAgain } =
      await Location.getForegroundPermissionsAsync();
    if (status === "granted") return null;
    return canAskAgain ? "ask" : "settings";
  } catch {
    return null;
  }
};

/**
 * Relit la permission (retour des reglages du telephone) : accordee, previent
 * les abonnes (envoi de la position, pilule du header) et renvoie true.
 */
export const refreshForegroundLocation = async () => {
  const { status } = await Location.getForegroundPermissionsAsync();
  if (status !== "granted") return false;
  notifyForegroundLocationStatus(status);
  return true;
};

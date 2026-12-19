import * as Notifications from "expo-notifications";
import { PermissionsAndroid, Platform } from "react-native";

/**
 * Permission notifications de l'OS : SEUL point de demande de l'app
 * (etape d'onboarding, switch des Settings). La connexion ne demande plus rien.
 * La synchro du jeton en base reste dans `useNotificationSetup` (elle exige un
 * compte connecte) : elle s'abonne a `onNotificationPermissionGranted`.
 */

type GrantedListener = () => void;
const grantedListeners = new Set<GrantedListener>();

/**
 * Prevenu quand l'onboarding obtient la permission (popup, ou retour des
 * reglages du telephone) : `app/_layout` enregistre alors le jeton push du
 * compte connecte, sans attendre la prochaine connexion. Le switch des
 * Settings n'en a pas besoin : son `setup` enregistre lui-meme le jeton.
 */
export const onNotificationPermissionGranted = (l: GrantedListener) => {
  grantedListeners.add(l);
  return () => {
    grantedListeners.delete(l);
  };
};

/** Previent les abonnes que la permission est desormais accordee. */
export const notifyNotificationPermissionGranted = () =>
  grantedListeners.forEach((l) => l());

/** Statut actuel, sans rien demander. */
export const getNotificationPermission = async () => {
  const { status, canAskAgain } = await Notifications.getPermissionsAsync();
  return { status, canAskAgain };
};

/**
 * Ce qu'il reste a faire pour obtenir la permission :
 * - `null`     : deja accordee (ou web, ou lecture impossible) ;
 * - `ask`      : l'OS peut encore afficher sa popup ;
 * - `settings` : refusee definitivement (iOS : une seule demande ; Android 13+ :
 *                deux refus ; Android < 13 : coupee dans les reglages), seuls
 *                les reglages du telephone peuvent la rendre.
 */
export const getNotificationPermissionMode = async (): Promise<
  "ask" | "settings" | null
> => {
  if (Platform.OS === "web") return null;
  try {
    const { status, canAskAgain } = await getNotificationPermission();
    if (status === "granted") return null;
    return canAskAgain ? "ask" : "settings";
  } catch {
    return null;
  }
};

/**
 * Ouvre la popup systeme si l'OS le permet encore, et renvoie le statut final.
 * Android 13+ : `POST_NOTIFICATIONS` (une seule popup, le statut est relu
 * ensuite sans redemander : deux appels a la suite en montraient deux).
 * Android < 13 : accordee d'office. iOS : alerte, son et badge.
 */
export const requestNotificationPermission =
  async (): Promise<Notifications.PermissionStatus> => {
    const current = await getNotificationPermission();
    if (current.status === "granted" || !current.canAskAgain) {
      return current.status;
    }
    return askOs();
  };

/** Popup systeme seule (appelee quand l'OS peut encore l'afficher). */
const askOs = async (): Promise<Notifications.PermissionStatus> => {
  if (Platform.OS === "android") {
    try {
      await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
      );
    } catch (e) {
      console.warn(
        "POST_NOTIFICATIONS permission request failed:",
        (e as Error).message,
      );
    }
    return (await getNotificationPermission()).status;
  }
  return (await Notifications.requestPermissionsAsync()).status;
};

/**
 * Relit la permission (retour des reglages du telephone) : accordee, previent
 * les abonnes (enregistrement du jeton push) et renvoie true.
 */
export const refreshNotificationPermission = async () => {
  const { status } = await getNotificationPermission();
  if (status !== "granted") return false;
  notifyNotificationPermissionGranted();
  return true;
};

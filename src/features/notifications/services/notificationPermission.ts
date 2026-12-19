import * as Notifications from "expo-notifications";
import { PermissionsAndroid, Platform } from "react-native";

/**
 * Permission notifications de l'OS : SEUL point de demande de l'app
 * (onboarding, connexion d'un compte « legacy », switch des Settings).
 * Service pur, sans etat : la synchro du jeton en base reste dans
 * `useNotificationSetup` (elle exige un compte connecte).
 */

/** Statut actuel, sans rien demander. */
export const getNotificationPermission = async () => {
  const { status, canAskAgain } = await Notifications.getPermissionsAsync();
  return { status, canAskAgain };
};

/**
 * L'OS peut-il encore afficher sa popup ? Faux si deja accordee ou refusee
 * definitivement (iOS : une seule demande ; Android 13+ : deux refus).
 */
export const canAskNotificationPermission = async () => {
  if (Platform.OS === "web") return false;
  try {
    const { status, canAskAgain } = await getNotificationPermission();
    return status !== "granted" && canAskAgain;
  } catch {
    return false;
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

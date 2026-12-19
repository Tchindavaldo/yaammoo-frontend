import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Location from "expo-location";
import {
  backgroundLocationSupported,
  userBackgroundSupported,
} from "../tasks/backgroundLocationTask";
import {
  notifyForegroundLocationStatus,
  requestDisclosure,
} from "./locationPermission";

/**
 * « Toujours » déjà proposée au livreur (iOS) : la popup système ne s'affiche
 * qu'une fois par installation, on ne la redemande pas à chaque course.
 */
const DRIVER_ALWAYS_ASKED_KEY = "driver_location_always_asked";

/** Popup « Toujours » à proposer (iOS, « Pendant l'utilisation » accordée). */
const needsAlwaysPrompt = async () => {
  if (!userBackgroundSupported) return false;
  if (await AsyncStorage.getItem(DRIVER_ALWAYS_ASKED_KEY)) return false;
  const bg = await Location.getBackgroundPermissionsAsync();
  return bg.status !== "granted" && bg.canAskAgain;
};

/**
 * Tap « Lancer » d'une course (`DriverContext.updateStatus`) : SEUL moment où
 * le suivi GPS continu (temps réel) est demandé, jamais à la connexion.
 *
 * Écran de partage de position (`LocationDisclosureModal`, purpose
 * `delivery`, iOS ET Android) puis popup(s) système :
 * - « Pendant l'utilisation » si l'OS peut encore la proposer ;
 * - iOS : puis « Toujours », une seule fois (le suivi tient écran éteint et
 *   app en arrière-plan pendant toute la course).
 * Rien à proposer (tout déjà tranché) : aucun écran.
 *
 * La course part quel que soit le choix ; refusée, `useDeliveryTrackingSync`
 * prévient le livreur que le client ne pourra pas le suivre.
 * @returns true si « Pendant l'utilisation » est accordée.
 */
export const confirmDeliveryLocation = async (): Promise<boolean> => {
  if (!backgroundLocationSupported) return false;
  try {
    const fg = await Location.getForegroundPermissionsAsync();
    const askForeground = fg.status !== "granted" && fg.canAskAgain;
    if (fg.status !== "granted" && !askForeground) return false;
    // « Toujours » ne se demande qu'avec « Pendant l'utilisation » accordée :
    // si elle reste à demander, on suppose qu'elle le sera.
    const askAlways = askForeground
      ? userBackgroundSupported &&
        !(await AsyncStorage.getItem(DRIVER_ALWAYS_ASKED_KEY))
      : await needsAlwaysPrompt();
    if (!askForeground && !askAlways) return true;

    if (!(await requestDisclosure("delivery"))) {
      return fg.status === "granted";
    }

    let status = fg.status;
    if (askForeground) {
      status = (await Location.requestForegroundPermissionsAsync()).status;
      notifyForegroundLocationStatus(status);
    }
    if (status === "granted" && askAlways) {
      await AsyncStorage.setItem(DRIVER_ALWAYS_ASKED_KEY, "1");
      await Location.requestBackgroundPermissionsAsync();
    }
    return status === "granted";
  } catch (error) {
    console.warn("Permission de localisation (course) impossible:", error);
    return false;
  }
};

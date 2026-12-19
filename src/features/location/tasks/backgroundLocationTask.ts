import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants, { ExecutionEnvironment } from "expo-constants";
import * as Location from "expo-location";
import * as TaskManager from "expo-task-manager";
import type { User } from "firebase/auth";
import { AppState, Platform } from "react-native";
import { auth } from "@/src/services/firebase";
import { driverLocationService } from "../services/driverLocationService";
import { userLocationService } from "../services/userLocationService";
import {
  buildDriverPositionPayload,
  buildLocationPayload,
} from "../utils/buildLocationPayload";
import {
  DELIVERY_MIN_SEND_MS,
  deliveryTrackingOptions,
  getTrackingMode,
  setTrackingMode,
  USER_MIN_INTERVAL_MS,
} from "./trackingModes";

/**
 * Suivi continu de la position (app en arrière-plan ou écran éteint) : UNIQUEMENT
 * pour un livreur en course (mode `delivery`, iOS et Android). Le suivi continu
 * d'un utilisateur ordinaire n'existe plus : sa position n'est envoyée qu'app
 * ouverte (`useUserLocationSync`). Voir `trackingModes.ts`.
 *
 * Ce module est importé par le point d'entrée `index.js`, AVANT expo-router :
 * Android exécute la tâche sans monter l'interface, une définition placée dans
 * un écran ne serait jamais chargée et la tâche tournerait à vide.
 */
export const BACKGROUND_LOCATION_TASK = "yaammoo-background-location";

/** Dernier envoi réussi de la position utilisateur par la tâche (ms). */
const LAST_SENT_KEY = "user_location_bg_last_sent";
/** Dernier envoi réussi de la position livreur (ms). */
const DRIVER_LAST_SENT_KEY = "driver_location_last_sent";

/** Expo Go n'a pas la localisation arrière-plan ; le web non plus. */
export const backgroundLocationSupported =
  Platform.OS !== "web" &&
  Constants.executionEnvironment !== ExecutionEnvironment.StoreClient;

/**
 * Permission « Toujours » : iOS seulement, demandée au lancement d'une course
 * (`confirmDeliveryLocation`), jamais à la connexion. Android n'a pas
 * `ACCESS_BACKGROUND_LOCATION` (refusée par Google Play) : le mode livraison
 * y tourne en service de premier plan avec « Pendant l'utilisation ».
 * ⚠️ Sur Android, `getBackgroundPermissionsAsync` lève une exception sans
 * cette permission au manifeste : ne l'appeler que si ce flag est vrai.
 */
export const userBackgroundSupported =
  backgroundLocationSupported && Platform.OS === "ios";

type LocationTaskData = { locations?: Location.LocationObject[] };

const elapsedSince = async (key: string) =>
  Date.now() - (Number(await AsyncStorage.getItem(key)) || 0);

/** Livreur en course : position poussée aux clients, au plus toutes les 8 s. */
const sendDriverPosition = async (
  position: Location.LocationObject,
  user: User,
) => {
  if ((await elapsedSince(DRIVER_LAST_SENT_KEY)) < DELIVERY_MIN_SEND_MS) return;
  const { activeDeliveries } = await driverLocationService.send(
    buildDriverPositionPayload(position),
    await user.getIdToken(),
  );
  await AsyncStorage.setItem(DRIVER_LAST_SENT_KEY, String(Date.now()));
  // Courses closes ailleurs (marchand, autre appareil) : fin du mode livraison.
  if (activeDeliveries === 0) await stopDeliveryTracking();
};

/** Position de l'utilisateur (historique), au plus toutes les 15 min. */
const sendUserPosition = async (
  position: Location.LocationObject,
  user: User,
) => {
  if ((await elapsedSince(LAST_SENT_KEY)) < USER_MIN_INTERVAL_MS) return;
  const source =
    AppState.currentState === "active" ? "foreground" : "background";
  const payload = await buildLocationPayload(position, source);
  await userLocationService.send(payload, await user.getIdToken());
  await AsyncStorage.setItem(LAST_SENT_KEY, String(Date.now()));
};

if (Platform.OS !== "web") {
  TaskManager.defineTask<LocationTaskData>(
    BACKGROUND_LOCATION_TASK,
    async ({ data, error }) => {
      const locations = data?.locations ?? [];
      const position = locations[locations.length - 1];
      if (error || !position) return;
      try {
        // Lancement à froid : la session Firebase est restaurée depuis
        // AsyncStorage avant de lire l'utilisateur.
        await auth.authStateReady();
        const user = auth.currentUser;
        if (!user) {
          // Déconnecté : plus personne à suivre.
          await stopBackgroundLocation();
          return;
        }
        if ((await getTrackingMode()) !== "delivery") {
          // Suivi utilisateur continu lancé par une version antérieure : il
          // n'existe plus (seul un livreur en course est suivi en continu).
          await stopLegacyUserTracking();
          return;
        }
        await sendDriverPosition(position, user).catch((e) =>
          console.warn("Position livreur impossible:", e),
        );
        await sendUserPosition(position, user);
      } catch (e) {
        console.warn("Localisation arrière-plan impossible:", e);
      }
    },
  );
}

const isStarted = () =>
  Location.hasStartedLocationUpdatesAsync(BACKGROUND_LOCATION_TASK);

/** (Re)lance la tâche avec les réglages du mode livraison. */
const restartInDelivery = async () => {
  if (await isStarted()) {
    await Location.stopLocationUpdatesAsync(BACKGROUND_LOCATION_TASK);
  }
  await setTrackingMode("delivery");
  await Location.startLocationUpdatesAsync(
    BACKGROUND_LOCATION_TASK,
    deliveryTrackingOptions(),
  );
};

/**
 * Arrête un suivi utilisateur continu lancé par une version antérieure (mode
 * `normal`, « Toujours » sur iOS, ancienne version Android). Une course en
 * cours (mode livraison) n'est pas touchée. Appelé à chaque connexion.
 */
export const stopLegacyUserTracking = async () => {
  if (!backgroundLocationSupported) return;
  if ((await getTrackingMode()) === "delivery") return;
  if (await isStarted()) {
    await Location.stopLocationUpdatesAsync(BACKGROUND_LOCATION_TASK);
  }
};

/** Arrête tout suivi (déconnexion). */
export const stopBackgroundLocation = async () => {
  if (!backgroundLocationSupported) return;
  await setTrackingMode("normal");
  if (await isStarted()) {
    await Location.stopLocationUpdatesAsync(BACKGROUND_LOCATION_TASK);
  }
};

/**
 * Livreur : passe la tâche en mode livraison (idempotent). À appeler app
 * ouverte (Android refuse de démarrer un service de premier plan sinon).
 * N'ouvre AUCUNE popup : la permission est demandée au tap « Lancer »
 * (`confirmDeliveryLocation`, `DriverContext.updateStatus`), pas à chaque
 * relance de l'app en pleine course.
 * @returns false si la localisation est refusée ou indisponible.
 */
export const startDeliveryTracking = async (): Promise<boolean> => {
  if (!backgroundLocationSupported) return false;
  const { status } = await Location.getForegroundPermissionsAsync();
  if (status !== "granted") return false;
  if ((await getTrackingMode()) === "delivery" && (await isStarted())) {
    return true;
  }
  await restartInDelivery();
  return true;
};

/** Fin des courses : arrêt du suivi continu. Sans effet hors mode livraison. */
export const stopDeliveryTracking = async () => {
  if (!backgroundLocationSupported) return;
  if ((await getTrackingMode()) !== "delivery") return;
  await setTrackingMode("normal");
  if (await isStarted()) {
    await Location.stopLocationUpdatesAsync(BACKGROUND_LOCATION_TASK);
  }
};

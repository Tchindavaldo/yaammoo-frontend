import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Location from "expo-location";
import { DS } from "@/src/theme/ds";
import { t } from "@/src/i18n";

/**
 * Mode de la tâche arrière-plan (`backgroundLocationTask`) :
 *
 * - `delivery` : livreur en course, seul suivi continu de l'app. Android :
 *                service de premier plan (notification permanente) ; iOS :
 *                indicateur bleu. Les deux suffisent avec « Pendant
 *                l'utilisation » ; « Toujours » (iOS, demandé au « Lancer »)
 *                le rend plus robuste.
 * - `normal`   : pas de course. Plus aucun suivi continu dans ce mode (celui
 *                d'un utilisateur ordinaire a été retiré) : une tâche trouvée
 *                en mode `normal` vient d'une ancienne version et s'arrête.
 *
 * Le mode est persisté : la tâche tourne sans interface (app fermée) et doit
 * savoir, à chaque position, si elle suit une course.
 */
export type TrackingMode = "normal" | "delivery";

const MODE_KEY = "location_tracking_mode";

/** Position de l'utilisateur pendant une course : au plus toutes les 15 min. */
export const USER_MIN_INTERVAL_MS = 15 * 60 * 1000;

/** Mode livraison : fréquence visée et écart minimal entre deux envois. */
const DELIVERY_INTERVAL_MS = 10 * 1000;
export const DELIVERY_MIN_SEND_MS = 8 * 1000;
const DELIVERY_MIN_DISTANCE_M = 15;

export const getTrackingMode = async (): Promise<TrackingMode> =>
  (await AsyncStorage.getItem(MODE_KEY)) === "delivery" ? "delivery" : "normal";

export const setTrackingMode = (mode: TrackingMode) =>
  AsyncStorage.setItem(MODE_KEY, mode);

export const deliveryTrackingOptions = (): Location.LocationTaskOptions => ({
  accuracy: Location.Accuracy.High,
  timeInterval: DELIVERY_INTERVAL_MS,
  distanceInterval: DELIVERY_MIN_DISTANCE_M,
  pausesUpdatesAutomatically: false,
  activityType: Location.ActivityType.OtherNavigation,
  // iOS : avec « Pendant l'utilisation », le suivi continue en arrière-plan
  // tant que l'indicateur bleu est affiché.
  showsBackgroundLocationIndicator: true,
  // Android : service de premier plan (app.json
  // `isAndroidForegroundServiceEnabled: true`). Démarré app ouverte
  // seulement (bouton « Lancer »), l'OS l'interdit sinon.
  foregroundService: {
    notificationTitle: t("Livraison en cours"),
    notificationBody: t(
      "Votre position est partagée avec le client jusqu'à la fin de la course.",
    ),
    notificationColor: DS.accent,
    killServiceOnDestroy: false,
  },
});

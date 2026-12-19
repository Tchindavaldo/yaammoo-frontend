"use no memo"; // langue a chaud : le React Compiler figerait les textes t() (cf. architecture/i18n.md)
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Location from "expo-location";
import { useCallback, useEffect, useRef } from "react";
import { AppState, Platform } from "react-native";
import { onForegroundLocationStatus } from "../services/locationPermission";
import {
  LocationSource,
  userLocationService,
} from "../services/userLocationService";
import {
  stopBackgroundLocation,
  stopLegacyUserTracking,
} from "../tasks/backgroundLocationTask";
import { buildLocationPayload } from "../utils/buildLocationPayload";
import { useLanguage } from "@/src/i18n";

/** Dernier envoi réussi (ms), partagé entre sessions. */
const LAST_SENT_KEY = "user_location_last_sent";
/** Écart minimal entre deux captures hors connexion (ouverture, premier plan). */
const MIN_INTERVAL_MS = 30 * 60 * 1000;

/**
 * Position de l'utilisateur, envoyée au backend :
 * - à la connexion (`capture("login")`, appelée après la synchro des
 *   notifications) : AUCUNE popup, la permission est demandée par l'étape
 *   « Localisation » de l'onboarding (qui revient à chaque ouverture tant
 *   qu'elle n'est pas accordée). Accordée, la position est envoyée
 *   (`POST /user/location`). Plus jamais de « Toujours » ici : le suivi
 *   continu n'existe que pendant une course du livreur
 *   (`confirmDeliveryLocation`) ;
 * - au retour au premier plan, au plus toutes les 30 min.
 *
 * Silencieux : ni loader ni toast, un échec (GPS lent, hors ligne) n'interrompt
 * pas l'utilisateur.
 */
export const useUserLocationSync = (isSignedIn: boolean) => {
  useLanguage();
  const running = useRef(false);

  const capture = useCallback(async (source: LocationSource, force = false) => {
    if (running.current || Platform.OS === "web") return;
    running.current = true;
    try {
      if (source !== "login" && !force) {
        const last = Number(await AsyncStorage.getItem(LAST_SENT_KEY));
        if (last && Date.now() - last < MIN_INTERVAL_MS) return;
      }

      // Suivi continu d'une ancienne version (« Toujours ») : arrêté.
      if (source === "login") {
        await stopLegacyUserTracking().catch(() => {});
      }

      const { status } = await Location.getForegroundPermissionsAsync();
      if (status !== "granted") return;

      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      await userLocationService.send(
        await buildLocationPayload(position, source),
      );
      await AsyncStorage.setItem(LAST_SENT_KEY, String(Date.now()));
    } catch (error) {
      console.warn("Capture de localisation impossible:", error);
    } finally {
      running.current = false;
    }
  }, []);

  // Retour au premier plan : nouvelle capture si la dernière a plus de 30 min.
  useEffect(() => {
    if (!isSignedIn) return;
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") void capture("foreground");
    });
    return () => sub.remove();
  }, [isSignedIn, capture]);

  // Permission accordée plus tard (étape d'onboarding, retour des réglages) :
  // envoi immédiat, sans attendre le prochain retour au premier plan.
  useEffect(() => {
    if (!isSignedIn) return;
    return onForegroundLocationStatus((status) => {
      if (status === "granted") void capture("foreground", true);
    });
  }, [isSignedIn, capture]);

  // Déconnexion (connecté → non connecté) : fin du suivi (course en cours). Pas au
  // démarrage, où `isSignedIn` vaut false le temps de charger la session.
  const wasSignedIn = useRef(false);
  useEffect(() => {
    if (wasSignedIn.current && !isSignedIn) {
      stopBackgroundLocation().catch((error) =>
        console.warn("Arrêt du suivi de localisation impossible:", error),
      );
    }
    wasSignedIn.current = isSignedIn;
  }, [isSignedIn]);

  return { capture };
};

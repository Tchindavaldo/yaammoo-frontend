import * as Location from "expo-location";
import { useCallback, useEffect, useState } from "react";
import { Linking } from "react-native";
import { useLocationAccess } from "@/src/features/location/hooks/useLocationAccess";
import { requestForegroundLocation } from "@/src/features/location/services/locationPermission";
import type { LatLng } from "@/src/features/orders/services/orderTrackingService";

/** Meme rythme que le suivi envoye au client : l'itineraire n'a pas besoin de plus. */
const INTERVAL_MS = 10 * 1000;
const DISTANCE_M = 15;

const toPoint = ({ coords }: Location.LocationObject): LatLng => ({
  latitude: coords.latitude,
  longitude: coords.longitude,
});

/**
 * Position du telephone du livreur, tant que l'onglet Itineraire est ouvert.
 * Rien n'est envoye au serveur ici. `blocked` : permission a accorder (`enable`).
 */
export function useMyPosition() {
  const { state, canAskAgain } = useLocationAccess();
  const [position, setPosition] = useState<LatLng | null>(null);

  useEffect(() => {
    if (state !== "granted") return;
    let cancelled = false;
    let sub: Location.LocationSubscription | null = null;
    (async () => {
      try {
        const last = await Location.getLastKnownPositionAsync();
        if (!cancelled && last) setPosition((prev) => prev ?? toPoint(last));
        const watcher = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.High,
            timeInterval: INTERVAL_MS,
            distanceInterval: DISTANCE_M,
          },
          (next) => setPosition(toPoint(next)),
        );
        if (cancelled) watcher.remove();
        else sub = watcher;
      } catch (e) {
        console.warn("Position du livreur indisponible:", e);
      }
    })();
    return () => {
      cancelled = true;
      sub?.remove();
    };
  }, [state]);

  const enable = useCallback(async () => {
    try {
      if (canAskAgain) await requestForegroundLocation("delivery");
      else await Linking.openSettings();
    } catch (e) {
      console.warn("Demande de localisation impossible:", e);
    }
  }, [canAskAgain]);

  return { position, blocked: state === "blocked", canAskAgain, enable };
}

import * as Linking from "expo-linking";
import { Platform } from "react-native";
import type { DriverStop } from "./driverStops";

export const canOpenGoogleMaps = (stop: DriverStop) => !!stop.coords || !!stop.query;

/**
 * Ouvre l'itineraire vers un arret dans Google Maps (jamais Apple Maps : pas
 * d'itineraire au Cameroun). Position inconnue : recherche par nom et adresse.
 * Application absente : site de Google Maps.
 */
export async function openGoogleMaps(stop: DriverStop) {
  if (!canOpenGoogleMaps(stop)) return;
  const target = stop.coords
    ? `${stop.coords.latitude},${stop.coords.longitude}`
    : encodeURIComponent(stop.query);
  const web = `https://www.google.com/maps/dir/?api=1&destination=${target}&travelmode=driving`;
  const app = Platform.select({
    ios: `comgooglemaps://?daddr=${target}&directionsmode=driving`,
    android: `google.navigation:q=${target}&mode=d`,
    default: web,
  });
  const supported = await Linking.canOpenURL(app).catch(() => false);
  await Linking.openURL(supported ? app : web).catch((e) =>
    console.warn("Ouverture de Google Maps impossible:", e),
  );
}

import type { DeliveryUser } from "@/src/features/merchant/utils/merchantOrderSheetData";
import type {
  LatLng,
  OrderPickup,
  OrderTracking,
} from "@/src/features/orders/services/orderTrackingService";
import { t } from "@/src/i18n";
import type { Commande } from "@/src/types";

/**
 * Les deux arrets d'une course : la boutique (recuperer), puis le client
 * (livrer). « Lancer » (`delivering`) vaut recuperation : avant, on va a la
 * boutique ; apres, chez le client. Utilise par les onglets Livraison et
 * Itineraire de la fiche commande du livreur.
 */
export type StopKind = "pickup" | "dropoff";
export type StopState = "todo" | "now" | "done";

export interface DriverStop {
  kind: StopKind;
  state: StopState;
  title: string;
  detail: string;
  /** Nom court de la destination : « Vers {{a}} ». */
  target: string;
  coords: LatLng | null;
  /** Texte cherche dans Google Maps quand la position est inconnue. */
  query: string;
}

const COORDS = /^-?\d+\.\d+,\s*-?\d+\.\d+$/;

/** « 3.88,11.50 » (position envoyee par le client) : coordonnees, sinon null. */
const parseCoords = (address?: string): LatLng | null => {
  if (!address || !COORDS.test(address)) return null;
  const [latitude, longitude] = address.split(",").map((p) => parseFloat(p.trim()));
  return { latitude, longitude };
};

const pickupCoords = (pickup?: OrderPickup | null): LatLng | null =>
  pickup && typeof pickup.latitude === "number" && typeof pickup.longitude === "number"
    ? { latitude: pickup.latitude, longitude: pickup.longitude }
    : null;

const joined = (parts: (string | null | undefined | false)[]) => parts.filter(Boolean).join(", ");

export function buildStops(
  order: Commande,
  client: DeliveryUser,
  tracking: OrderTracking | null,
): { pickup: DriverStop; dropoff: DriverStop; current: DriverStop | null } {
  const delivered = order.status === "delivered";
  const collected = delivered || order.status === "delivering";
  const shop = tracking?.pickup;
  const address: string = order.delivery?.location || "";
  const orderCoords = parseCoords(address);
  // Adresse ecrite, seulement si elle dit plus que la zone.
  const written = !orderCoords && address !== client.zone ? address : "";

  const pickup: DriverStop = {
    kind: "pickup",
    state: collected ? "done" : "now",
    title: shop?.name || t("Restaurant"),
    detail: shop?.address || shop?.city || "",
    target: shop?.name || t("Restaurant"),
    coords: pickupCoords(shop),
    query: shop?.name ? joined([shop.name, shop.address, shop.city]) : "",
  };
  const dropoff: DriverStop = {
    kind: "dropoff",
    state: delivered ? "done" : collected ? "now" : "todo",
    title: client.zone || client.name,
    detail: joined([!!client.zone && client.name, written]),
    target: client.name,
    coords: orderCoords ?? tracking?.destination ?? null,
    query: joined([written, client.zone, shop?.city]),
  };
  return { pickup, dropoff, current: delivered ? null : collected ? dropoff : pickup };
}

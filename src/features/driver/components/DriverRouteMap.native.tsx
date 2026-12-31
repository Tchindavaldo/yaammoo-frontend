import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useMemo, useRef } from "react";
import { StyleSheet, View } from "react-native";
import MapView, { Marker, Polyline } from "react-native-maps";
import type { LatLng } from "@/src/features/orders/services/orderTrackingService";
import { DS } from "@/src/theme/ds";
import type { StopKind } from "../utils/driverStops";

/**
 * Carte de l'itineraire du livreur. Copie dediee (R16) de `OrderTrackingMap`
 * (client) : le livreur (velo orange), l'arret (magasin ou maison, noir) et le
 * trace. Petite carte : elle suit les positions, gestes coupes. Carte agrandie
 * (`interactive`) : le livreur la deplace, `recenter` la recadre.
 */
export type DriverRouteMapProps = {
  me: LatLng | null;
  destination: LatLng | null;
  kind: StopKind;
  route?: LatLng[] | null;
  interactive?: boolean;
  /** Change de valeur : la carte agrandie se recadre. */
  recenter?: number;
};

const PADDING = 1.7;
/** Environ 1 km : pas de zoom excessif quand les deux points se touchent. */
const MIN_DELTA = 0.01;

const regionFor = (points: LatLng[]) => {
  const lats = points.map((p) => p.latitude);
  const lngs = points.map((p) => p.longitude);
  const [south, north] = [Math.min(...lats), Math.max(...lats)];
  const [west, east] = [Math.min(...lngs), Math.max(...lngs)];
  return {
    latitude: (south + north) / 2,
    longitude: (west + east) / 2,
    latitudeDelta: Math.max((north - south) * PADDING, MIN_DELTA),
    longitudeDelta: Math.max((east - west) * PADDING, MIN_DELTA),
  };
};

const DriverRouteMap: React.FC<DriverRouteMapProps> = ({
  me,
  destination,
  kind,
  route,
  interactive = false,
  recenter = 0,
}) => {
  const map = useRef<MapView>(null);
  const region = useMemo(() => {
    const points = [me, destination, ...(route ?? [])].filter(Boolean) as LatLng[];
    return points.length ? regionFor(points) : null;
  }, [me, destination, route]);
  const latest = useRef(region);
  useEffect(() => {
    latest.current = region;
  }, [region]);

  // Carte agrandie : recadree sur demande et quand le trace ou un point arrive,
  // jamais a chaque position (le livreur est peut-etre en train de la deplacer).
  const hasMe = !!me;
  const hasRoute = !!route?.length;
  const hasDestination = !!destination;
  useEffect(() => {
    if (interactive && latest.current) map.current?.animateToRegion(latest.current, 350);
  }, [interactive, recenter, hasMe, hasRoute, hasDestination]);

  if (!region) return <View style={styles.empty} />;

  return (
    <MapView
      ref={map}
      style={styles.map}
      {...(interactive ? { initialRegion: region } : { region })}
      zoomEnabled={interactive}
      scrollEnabled={interactive}
      rotateEnabled={false}
      pitchEnabled={false}
      toolbarEnabled={false}
    >
      {route && route.length > 1 ? (
        <Polyline
          coordinates={route}
          strokeColor={DS.accent}
          strokeWidth={5}
          lineCap="round"
          lineJoin="round"
        />
      ) : null}
      {destination ? (
        <Marker coordinate={destination} anchor={{ x: 0.5, y: 0.5 }}>
          <View style={styles.destination}>
            <Ionicons name={kind === "pickup" ? "storefront" : "home"} size={14} color={DS.onInk} />
          </View>
        </Marker>
      ) : null}
      {me ? (
        <Marker coordinate={me} anchor={{ x: 0.5, y: 0.5 }}>
          <View style={styles.me}>
            <Ionicons name="bicycle" size={18} color={DS.onInk} />
          </View>
        </Marker>
      ) : null}
    </MapView>
  );
};

const styles = StyleSheet.create({
  map: { flex: 1, width: "100%", height: "100%" },
  empty: { flex: 1, backgroundColor: DS.gray100 },
  me: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: DS.accent,
    borderWidth: 3,
    borderColor: DS.bg,
  },
  destination: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: DS.ink,
    borderWidth: 3,
    borderColor: DS.bg,
  },
});

export default DriverRouteMap;

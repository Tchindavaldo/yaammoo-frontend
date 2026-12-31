import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { LatLng } from "@/src/features/orders/services/orderTrackingService";
import { DS } from "@/src/theme/ds";
import type { StopKind } from "../utils/driverStops";

/** Web : `react-native-maps` n'existe pas, simple cadre (carte : `DriverRouteMap.native.tsx`). */
export type DriverRouteMapProps = {
  me: LatLng | null;
  destination: LatLng | null;
  kind: StopKind;
  route?: LatLng[] | null;
  interactive?: boolean;
  recenter?: number;
};

const DriverRouteMap: React.FC<DriverRouteMapProps> = () => (
  <View style={styles.box}>
    <Ionicons name="map-outline" size={26} color={DS.faint} />
  </View>
);

const styles = StyleSheet.create({
  box: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: DS.gray100 },
});

export default DriverRouteMap;

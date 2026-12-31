"use no memo"; // langue a chaud : le React Compiler figerait les textes t() (cf. architecture/i18n.md)
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import type { DeliveryUser } from "@/src/features/merchant/utils/merchantOrderSheetData";
import { DS } from "@/src/theme/ds";
import { t, useLanguage } from "@/src/i18n";
import type { DriverStop } from "../utils/driverStops";
import { DriverDeliverySteps } from "./DriverDeliverySteps";
import { DriverVoiceNote } from "./DriverVoiceNote";

type Props = {
  client: DeliveryUser;
  pickup: DriverStop;
  dropoff: DriverStop;
  onRoute: () => void;
};

/**
 * Onglet « Livraison » de la fiche du livreur : ou recuperer et ou livrer, puis
 * creneau, telephone, note et message vocal. Copie dediee (R16) de l'onglet
 * marchand, sans sa petite carte (l'onglet Itineraire la remplace).
 */
export function DriverDeliveryTab({ client, pickup, dropoff, onRoute }: Props) {
  useLanguage();
  return (
    <View style={styles.container}>
      <DriverDeliverySteps pickup={pickup} dropoff={dropoff} onRoute={onRoute} />
      <View style={styles.row}>
        <Info label={t("Créneau")} value={client.creneau} />
        <Info label={t("Téléphone")} value={client.phone} />
      </View>
      <View style={styles.row}>
        <Info label={t("Note de livraison")} value={client.note} />
      </View>
      {client.voiceNoteUri ? (
        <DriverVoiceNote key={client.voiceNoteUri} uri={client.voiceNoteUri} />
      ) : null}
    </View>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.info}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12, paddingBottom: 12 },
  row: { flexDirection: "row", gap: 10 },
  info: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 14,
    backgroundColor: DS.gray50,
    borderWidth: 1,
    borderColor: DS.gray100,
  },
  label: { fontSize: 11, lineHeight: 15, fontWeight: "600", color: DS.muted },
  value: { fontSize: 13, lineHeight: 19, fontWeight: "600", color: DS.text2 },
});

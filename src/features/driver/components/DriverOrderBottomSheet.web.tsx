import React from "react";
import type { Commande } from "@/src/types";
import MerchantOrderBottomSheet from "../../merchant/components/MerchantOrderBottomSheet";

type Props = { order: Commande; allOrders?: Commande[]; onClose: () => void };

/**
 * Web : la carte de l'onglet Livraison (`react-native-maps`) n'existe pas, on garde
 * la fiche marchand web. Les appels et le chat du livreur sont dans l'app mobile.
 */
export function DriverOrderBottomSheet(props: Props) {
  return <MerchantOrderBottomSheet {...props} visible />;
}

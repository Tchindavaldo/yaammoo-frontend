import { useCallback, useRef, useState } from "react";
import { Linking } from "react-native";
import { isCallActive, VoiceCall } from "@/modules/voice-call";
import { t } from "@/src/i18n";
import { showToast } from "@/src/services/globalToast";
import { useCalls } from "../context/CallContext";
import { startCall } from "../services/startCall";

/**
 * Bouton « Appeler » d'une commande. Partage par l'onglet Contact (livreur,
 * client), la discussion et la page d'appel, qui gardent chacun leur affichage.
 */
export function useOrderCall(orderId: string | undefined) {
  const { available, snapshot, fullScreenBlocked } = useCalls();
  const [starting, setStarting] = useState(false);
  const [unreached, setUnreached] = useState<{ orderId: string; phone: string } | null>(null);
  const running = useRef(false);

  /** L'appel en cours est celui de cette commande : le bouton y ramene. */
  const ongoing = !!orderId && isCallActive(snapshot) && snapshot.orderId === orderId;
  /** Numero reel de l'autre, quand internet ne permet pas de le joindre. */
  const phone = unreached && unreached.orderId === orderId ? unreached.phone : null;

  const call = useCallback(async () => {
    if (!orderId || running.current) return;
    if (ongoing) {
      VoiceCall?.showCallScreen().catch(() => {});
      return;
    }
    running.current = true;
    setStarting(true);
    const result = await startCall(orderId);
    running.current = false;
    setStarting(false);
    setUnreached(result.phone ? { orderId, phone: result.phone } : null);
    if (result.message) showToast(result.message, "error");
  }, [orderId, ongoing]);

  const callByPhone = useCallback(() => {
    if (!phone) return;
    Linking.openURL(`tel:${phone}`).catch(() =>
      showToast(t("Impossible d'ouvrir le téléphone."), "error"),
    );
  }, [phone]);

  return { available, ongoing, starting, phone, fullScreenBlocked, call, callByPhone };
}

/** Reglage Android 14+ : appel affiche en plein ecran, telephone verrouille. */
export const openFullScreenSettings = (): void => {
  VoiceCall?.openFullScreenSettings().catch(() => {});
};

import { requestRecordingPermissionsAsync } from "expo-audio";
import { isCallActive, VoiceCall } from "@/modules/voice-call";
import { apiErrorMessage } from "@/src/api/apiError";
import { getDeviceId } from "@/src/features/notifications/services/deviceId";
import { t } from "@/src/i18n";
import { releaseSound } from "@/src/services/audio/callAudio";
import { callRefusal, callService } from "./callService";

/** `phone` : internet ne permet pas de joindre l'autre, on propose son numero. */
export type StartCallResult = { ok: boolean; message?: string; phone?: string };

const refusalMessage = (code: string): string => {
  switch (code) {
    case "calls_disabled":
      return t("Les appels sont indisponibles pour le moment.");
    case "order_not_found":
    case "not_participant":
      return t("Cette commande n'est pas liée à votre compte.");
    case "not_delivering":
      return t("L'appel est possible seulement pendant la livraison.");
    case "callee_unreachable":
      return t("Injoignable par internet pour le moment.");
    case "incoming_call":
      return t("Cette personne vous appelle : répondez à son appel.");
    case "caller_busy":
      return t("Vous êtes déjà en appel.");
    case "callee_busy":
      return t("Déjà en appel. Réessayez dans un instant.");
    case "too_many_calls":
      return t("Trop d'appels pour cette commande. Envoyez un message.");
    default:
      return "";
  }
};

/**
 * Lance l'appel d'une commande : micro, creation par le serveur, puis ecran
 * d'appel natif. L'autre est designe par la commande, jamais choisi par l'app.
 */
export async function startCall(orderId: string): Promise<StartCallResult> {
  if (!VoiceCall) return { ok: false, message: refusalMessage("calls_disabled") };
  if (isCallActive(VoiceCall.getState()) || VoiceCall.isBusy()) {
    return { ok: false, message: refusalMessage("caller_busy") };
  }

  // Tout est dans le `try` : une erreur laissee passer bloquerait le bouton « Appeler ».
  try {
    const { granted } = await requestRecordingPermissionsAsync();
    if (!granted) {
      return {
        ok: false,
        message: t("Autorisez le micro dans les réglages du téléphone pour appeler."),
      };
    }
    releaseSound();
    const deviceId = await getDeviceId();
    const credentials = await callService.start(orderId, deviceId);
    if (await VoiceCall.startOutgoing(credentials)) return { ok: true };
    // Le telephone de l'autre sonne deja : sans ce signal, il sonnerait dans le vide.
    callService.abandon(credentials, deviceId).catch(() => {});
    return { ok: false, message: t("L'appel n'a pas pu être lancé. Réessayez.") };
  } catch (error: any) {
    const { code, phone } = callRefusal(error);
    if (code === "callee_unreachable" && phone) return { ok: false, phone };
    return {
      ok: false,
      message:
        refusalMessage(code) ||
        apiErrorMessage(error) ||
        t("L'appel n'a pas pu être lancé. Réessayez."),
    };
  }
}

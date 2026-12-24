import { setAudioModeAsync } from "expo-audio";
import { VoiceCall } from "@/modules/voice-call";
import { t } from "@/src/i18n";
import { showToast } from "@/src/services/globalToast";

/**
 * Pendant un appel (dans l'app ou avec l'operateur), le son du telephone lui
 * appartient : lire ou enregistrer une note vocale changerait ses reglages et
 * couperait la conversation, sur iPhone surtout (architecture/calls.md).
 */
export const inCall = (): boolean => !!VoiceCall?.isBusy();

/** Un appel empeche d'utiliser une note vocale : previent l'utilisateur et rend `true`. */
export function blockedByCall(): boolean {
  if (!inCall()) return false;
  showToast(t("Terminez l'appel pour utiliser les notes vocales."), "info");
  return true;
}

/** Son du telephone : micro ouvert (`record`) ou simple ecoute. Sans effet pendant un appel. */
export async function setVoiceNoteMode(mode: "record" | "listen"): Promise<void> {
  if (inCall()) return;
  // iOS : sans `playsInSilentMode`, le bouton silencieux coupe la lecture.
  await setAudioModeAsync({ allowsRecording: mode === "record", playsInSilentMode: true });
}

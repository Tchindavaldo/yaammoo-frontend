import { Platform } from "react-native";
import { VoiceCall } from "@/modules/voice-call";
import { Config } from "@/src/api/config";
import { APP_VERSION } from "@/src/api/version";
import { getDeviceId } from "@/src/features/notifications/services/deviceId";
import { storage } from "@/src/utils/storage";
import { callService } from "./callService";

/**
 * Enregistrement de ce telephone aupres du serveur d'appels (« il sait sonner, a telle
 * adresse »). Ce que le serveur a accepte est garde sur le telephone : rien ne part a
 * l'ouverture de l'app tant que rien n'a change, et la confirmation repart au plus une
 * fois par semaine.
 */
const RECORD_KEY = "call_device";
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

/** Dernier enregistrement accepte par le serveur. */
interface DeviceRecord {
  /** Serveur, compte, telephone, adresse de sonnerie, version : l'un change, on recommence. */
  key: string;
  at: number;
}

/** « Appels coupes » : vaut pour cette session, redemande a la prochaine ouverture. */
let refusedKey: string | null = null;

/** Une operation a la fois : une deconnexion attend la fin d'un enregistrement en cours. */
let last: Promise<unknown> = Promise.resolve();
const oneAtATime = <T>(run: () => Promise<T>): Promise<T> => {
  const next = last.then(run);
  last = next.catch(() => {});
  return next;
};

/** Dit au serveur ou faire sonner ce telephone, s'il ne le sait pas deja. Rend `true` si les appels sont possibles. */
export const registerCallDevice = (userId: string): Promise<boolean> =>
  oneAtATime(async () => {
    if (!VoiceCall) return false;
    const token = await VoiceCall.getPushToken();
    const deviceId = await getDeviceId();
    const record: DeviceRecord | null = await storage.get(RECORD_KEY);

    if (!token) {
      // Notifications coupees : ce telephone ne sonne plus, mais peut appeler.
      // iPhone : l'adresse n'est pas encore connue, `onPushToken` la donnera.
      if (Platform.OS === "android" && record) {
        await callService.removeDevice(deviceId);
        await storage.remove(RECORD_KEY);
      }
      return true;
    }

    const key = [Config.apiUrl, userId, deviceId, token, APP_VERSION].join("|");
    if (record?.key === key && Math.abs(Date.now() - record.at) < MAX_AGE_MS) return true;
    if (refusedKey === key) return false;

    const enabled = await callService.registerDevice({
      deviceId,
      platform: Platform.OS === "ios" ? "ios" : "android",
      token,
      appVersion: APP_VERSION,
    });
    refusedKey = enabled ? null : key;
    if (enabled) {
      const accepted: DeviceRecord = { key, at: Date.now() };
      await storage.set(RECORD_KEY, accepted);
    }
    return enabled;
  });

/** Deconnexion : ce telephone ne sonne plus pour ce compte. A appeler avant la fin de la session. */
export const removeCallDevice = (): Promise<void> =>
  oneAtATime(async () => {
    if (!VoiceCall) return;
    await storage.remove(RECORD_KEY);
    await callService.removeDevice(await getDeviceId());
  });

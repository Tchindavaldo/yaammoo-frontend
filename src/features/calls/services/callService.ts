import axios from "axios";
import { Config } from "@/src/api/config";
import type { CallCredentials } from "@/modules/voice-call";

const BASE = () => `${Config.apiUrl}/call`;

/**
 * Le serveur repond en une seconde : au-dela, mieux vaut rendre la main a l'utilisateur
 * (appel lance, deconnexion).
 */
const TIMEOUT_MS = 15_000;

/** Refus du serveur. `phone` : numero reel de l'autre, si internet ne permet pas de le joindre. */
export type CallRefusal = { code: string; phone: string };

/**
 * API des appels (backend `architecture/calls.md`). Le jeton Firebase, pose par
 * `setupHttp.ts`, dit qui appelle ; la commande dit qui est appele.
 */
export const callService = {
  async start(orderId: string, deviceId: string): Promise<CallCredentials> {
    const res = await axios.post(BASE(), { orderId, deviceId }, { timeout: TIMEOUT_MS });
    return res.data?.data;
  },

  /** Appel qui sonne en ce moment pour ce compte, sinon `null`. */
  async incoming(): Promise<CallCredentials | null> {
    const res = await axios.get(`${BASE()}/incoming`);
    return res.data?.data ?? null;
  },

  /** Ce telephone sait sonner. Rend `false` si les appels sont coupes. */
  async registerDevice(device: {
    deviceId: string;
    platform: "ios" | "android";
    token: string;
    appVersion: string;
  }): Promise<boolean> {
    const res = await axios.post(`${BASE()}/device`, device, { timeout: TIMEOUT_MS });
    return res.data?.data?.enabled === true;
  },

  /** Deconnexion, ou notifications coupees : ce telephone ne sonne plus pour ce compte. */
  async removeDevice(deviceId: string): Promise<void> {
    await axios.post(`${BASE()}/device/remove`, { deviceId }, { timeout: TIMEOUT_MS });
  },

  /** Appel cree par le serveur mais que ce telephone n'a pas pu lancer. */
  async abandon(credentials: CallCredentials, deviceId: string): Promise<void> {
    await axios.post(
      `${BASE()}/${encodeURIComponent(credentials.callId)}/end`,
      { deviceId, reason: "failed" },
      { headers: { "x-call-secret": credentials.secret } },
    );
  },
};

export const callRefusal = (error: any): CallRefusal => {
  const body = error?.response?.data;
  return {
    code: typeof body?.code === "string" ? body.code : "",
    phone: typeof body?.data?.peerPhone === "string" ? body.data.peerPhone : "",
  };
};

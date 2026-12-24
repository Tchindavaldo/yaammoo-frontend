import { requireOptionalNativeModule, type NativeModule } from "expo";

/**
 * Appel vocal livreur <-> client, entierement natif : l'appel sonne et parle
 * meme quand le JavaScript ne tourne pas (telephone verrouille, app fermee).
 * L'app se contente de creer l'appel aupres du serveur et de le confier au module.
 *
 * ⚠️ `VoiceCall` vaut `null` sur une build plus ancienne et sur le web : le bouton
 * « Appeler » disparait, rien d'autre ne change.
 */

/** Ou en est l'appel, vu de CE telephone. */
export type CallPhase = "idle" | "outgoing" | "incoming" | "connecting" | "connected" | "ended";

/** Photo de l'appel a un instant. Jamais le jeton, la cle ni le numero de l'autre. */
export type CallSnapshot = {
  phase: CallPhase;
  callId: string | null;
  orderId: string | null;
  peerName: string | null;
  peerRole: "driver" | "client" | null;
  /** Le telephone de l'autre sonne vraiment : sa connexion est active. */
  remoteRinging: boolean;
  /** Aucun signal de l'autre telephone : l'appel par l'operateur est propose. */
  unreachable: boolean;
  /** Debut de la conversation (ms), 0 avant. */
  connectedAt: number;
  muted: boolean;
  link: "good" | "weak" | "reconnecting";
  route: "earpiece" | "speaker" | "bluetooth" | "headset";
  endReason: string | null;
};

/** Reponse du serveur a un appel, transmise telle quelle (tout est du texte). */
export type CallCredentials = Record<string, string>;

export type CallConfig = {
  apiUrl: string;
  appVersion: string;
  deviceId: string;
  /** Compte connecte ; `null` a la deconnexion : ce telephone ne sonne plus. */
  userId: string | null;
  labels: Record<string, string>;
  /** Couleurs passees par `processColor`. */
  theme: Record<string, number>;
};

type CallEvents = {
  onCallState: (snapshot: CallSnapshot) => void;
  /** Adresse d'appel de ce telephone (FCM, ou VoIP sur iPhone). */
  onPushToken: (event: { token: string }) => void;
};

declare class VoiceCallModule extends NativeModule<CallEvents> {
  configure(config: CallConfig): Promise<void>;
  /** `null` : ce telephone ne pourrait pas sonner (notifications coupees), ou pas encore connu. */
  getPushToken(): Promise<string | null>;
  getState(): CallSnapshot;
  /** Deja en appel, dans l'app ou avec l'operateur. */
  isBusy(): boolean;
  /** `false` si l'appel n'a pas pu partir (deja en appel, micro refuse). */
  startOutgoing(credentials: CallCredentials): Promise<boolean>;
  receiveIncoming(credentials: CallCredentials): Promise<void>;
  updateState(state: string): Promise<void>;
  showCallScreen(): Promise<void>;
  /** Android 14+ : appel plein ecran autorise telephone verrouille. Toujours vrai ailleurs. */
  canUseFullScreen(): boolean;
  openFullScreenSettings(): Promise<void>;
}

export const VoiceCall = requireOptionalNativeModule<VoiceCallModule>("VoiceCall");

export const NO_CALL: CallSnapshot = {
  phase: "idle",
  callId: null,
  orderId: null,
  peerName: null,
  peerRole: null,
  remoteRinging: false,
  unreachable: false,
  connectedAt: 0,
  muted: false,
  link: "good",
  route: "earpiece",
  endReason: null,
};

/** Un appel occupe ce telephone ; un appel termine mais encore affiche ne compte pas. */
export const isCallActive = (snapshot: CallSnapshot): boolean =>
  snapshot.phase !== "idle" && snapshot.phase !== "ended";

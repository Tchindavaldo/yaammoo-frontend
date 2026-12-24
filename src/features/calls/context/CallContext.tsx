import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { AppState, Platform } from "react-native";
import { isCallActive, NO_CALL, VoiceCall, type CallSnapshot } from "@/modules/voice-call";
import { Config } from "@/src/api/config";
import { APP_VERSION } from "@/src/api/version";
import { useAuth } from "@/src/features/auth/context/AuthContext";
import { getDeviceId } from "@/src/features/notifications/services/deviceId";
import { onNotificationPermissionGranted } from "@/src/features/notifications/services/notificationPermission";
import { useOnlineAccount } from "@/src/hooks/useOnlineAccount";
import { useLanguage } from "@/src/i18n";
import { socketService } from "@/src/services/socket";
import { registerCallDevice } from "../services/callDevice";
import { callLabels, callTheme } from "../services/callLabels";
import { callService } from "../services/callService";

interface CallContextValue {
  /** Faux : build sans le module natif, ou appels coupes par le serveur. */
  available: boolean;
  snapshot: CallSnapshot;
  /** Android 14+ : un appel recu telephone verrouille n'arrivera qu'en banniere. */
  fullScreenBlocked: boolean;
}

const CallContext = createContext<CallContextValue | undefined>(undefined);

const warn = (what: string) => (e: any) => console.warn(`[calls] ${what}`, e?.message || e);

/**
 * Le serveur signale un appel qui sonne (`callIncoming`) : l'app n'a rien a lui demander
 * a l'ouverture. Le socket ne porte jamais la cle de l'appel, elle se lit ici.
 * Android seulement : un iPhone sonne par sa push d'appel.
 */
const receiveIncomingCall = async () => {
  if (!VoiceCall || Platform.OS !== "android") return;
  if (isCallActive(VoiceCall.getState())) return;
  try {
    const credentials = await callService.incoming();
    if (credentials) await VoiceCall.receiveIncoming(credentials);
  } catch (e) {
    warn("appel entrant non lu")(e);
  }
};

/**
 * Relie l'app au module d'appel natif : compte connecte, textes traduits, adresse
 * de sonnerie de ce telephone, etat de l'appel. L'appel lui-meme (ecran, son,
 * sonnerie) vit dans le module et n'attend rien d'ici (architecture/calls.md).
 */
export const CallProvider = ({ children }: { children: ReactNode }) => {
  const language = useLanguage();
  const { user, userData, loading, isSignedIn } = useAuth();
  const onlineId = useOnlineAccount();
  const userId = isSignedIn ? (userData?.uid ?? null) : null;
  // Deconnexion certaine, jamais un profil encore en chargement : repondre a un
  // appel lance aussi l'app, et couper le compte raccrocherait.
  const signedOut = !loading && !user && !userData;

  /** Compte pour lequel le serveur accepte les appels de ce telephone. */
  const [enabledFor, setEnabledFor] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<CallSnapshot>(() => VoiceCall?.getState() ?? NO_CALL);
  const [fullScreenBlocked, setFullScreenBlocked] = useState(false);

  useEffect(() => {
    if (!VoiceCall) return;
    const sub = VoiceCall.addListener("onCallState", setSnapshot);
    setSnapshot(VoiceCall.getState());
    return () => sub.remove();
  }, []);

  useEffect(() => {
    const native = VoiceCall;
    if (!native || (!userId && !signedOut)) return;
    getDeviceId()
      .then((deviceId) =>
        native.configure({
          apiUrl: Config.apiUrl,
          appVersion: APP_VERSION,
          deviceId,
          userId,
          labels: callLabels(),
          theme: callTheme(),
        }),
      )
      .catch(warn("configuration"));
  }, [userId, signedOut, language]);

  /** Une fois l'app a l'ecran ; aucune requete si le serveur sait deja joindre ce telephone. */
  const register = useCallback(async () => {
    if (!onlineId) return;
    try {
      const enabled = await registerCallDevice(onlineId);
      setEnabledFor(enabled ? onlineId : null);
    } catch (e) {
      // Reseau coupe, ou serveur sans les appels : reessaye au retour dans l'app.
      warn("telephone non enregistre")(e);
    }
  }, [onlineId]);

  // Compte pret, adresse de sonnerie changee, notifications autorisees, retour dans l'app.
  useEffect(() => {
    if (!VoiceCall) return;
    const native = VoiceCall;
    const check = () => {
      setFullScreenBlocked(!native.canUseFullScreen());
      register();
    };
    check();
    const token = native.addListener("onPushToken", check);
    const stopPermission = onNotificationPermissionGranted(check);
    const app = AppState.addEventListener("change", (state) => {
      if (state === "active") check();
    });
    return () => {
      token.remove();
      stopPermission();
      app.remove();
    };
  }, [register]);

  useEffect(() => {
    if (!VoiceCall || !userId) return;
    const native = VoiceCall;
    const socket = socketService.getSocket();
    const onUpdated = (payload: { data?: object }) => {
      if (payload?.data) native.updateState(JSON.stringify(payload.data)).catch(warn("etat"));
    };
    socket.on("callIncoming", receiveIncomingCall);
    socket.on("callUpdated", onUpdated);
    return () => {
      socket.off("callIncoming", receiveIncomingCall);
      socket.off("callUpdated", onUpdated);
    };
  }, [userId]);

  const available = !!VoiceCall && !!userId && enabledFor === userId;
  const value = useMemo<CallContextValue>(
    () => ({ available, snapshot, fullScreenBlocked }),
    [available, snapshot, fullScreenBlocked],
  );

  return <CallContext.Provider value={value}>{children}</CallContext.Provider>;
};

export function useCalls(): CallContextValue {
  const context = useContext(CallContext);
  if (!context) throw new Error("useCalls doit etre utilise dans CallProvider");
  return context;
}

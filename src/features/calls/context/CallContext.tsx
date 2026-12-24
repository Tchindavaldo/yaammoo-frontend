import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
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
import { useLanguage } from "@/src/i18n";
import { socketService } from "@/src/services/socket";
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
 * Relie l'app au module d'appel natif : compte connecte, textes traduits, adresse
 * de sonnerie de ce telephone, etat de l'appel. L'appel lui-meme (ecran, son,
 * sonnerie) vit dans le module et n'attend rien d'ici (architecture/calls.md).
 */
export const CallProvider = ({ children }: { children: ReactNode }) => {
  const language = useLanguage();
  const { user, userData, loading, isSignedIn } = useAuth();
  const userId = isSignedIn ? (userData?.uid ?? null) : null;
  // Deconnexion certaine, jamais un profil encore en chargement : repondre a un
  // appel lance aussi l'app, et couper le compte raccrocherait.
  const signedOut = !loading && !user && !userData;

  const [enabled, setEnabled] = useState(false);
  const [snapshot, setSnapshot] = useState<CallSnapshot>(() => VoiceCall?.getState() ?? NO_CALL);
  const [fullScreenBlocked, setFullScreenBlocked] = useState(false);
  const registered = useRef("");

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

  /** Dit au serveur ou faire sonner ce telephone. Un seul envoi par adresse et par ouverture. */
  const register = useCallback(async () => {
    if (!VoiceCall || !userId) return;
    try {
      const token = await VoiceCall.getPushToken();
      const key = `${userId}|${token ?? ""}`;
      if (registered.current === key) return;
      const deviceId = await getDeviceId();
      if (token) {
        const on = await callService.registerDevice({
          deviceId,
          platform: Platform.OS === "ios" ? "ios" : "android",
          token,
          appVersion: APP_VERSION,
        });
        setEnabled(on);
      } else {
        // Notifications coupees : ce telephone ne sonne plus, mais peut appeler.
        // iPhone : l'adresse n'est pas encore connue, `onPushToken` la donnera.
        if (Platform.OS === "android") await callService.removeDevice(deviceId);
        setEnabled(true);
      }
      registered.current = key;
    } catch (e) {
      // Reseau coupe, ou serveur sans les appels : reessaye au retour dans l'app.
      warn("telephone non enregistre")(e);
    }
  }, [userId]);

  useEffect(() => {
    registered.current = "";
    setEnabled(false);
    register();
  }, [register]);

  useEffect(() => {
    if (!VoiceCall) return;
    const sub = VoiceCall.addListener("onPushToken", () => void register());
    const stop = onNotificationPermissionGranted(() => void register());
    return () => {
      sub.remove();
      stop();
    };
  }, [register]);

  /**
   * Appel qui sonne en ce moment, demande au serveur : le socket ne porte jamais
   * la cle de l'appel. Android seulement : un iPhone sonne par sa push d'appel.
   */
  const checkIncoming = useCallback(async () => {
    if (!VoiceCall || Platform.OS !== "android" || !userId || !enabled) return;
    if (isCallActive(VoiceCall.getState())) return;
    try {
      const credentials = await callService.incoming();
      if (credentials) await VoiceCall.receiveIncoming(credentials);
    } catch (e) {
      warn("appel entrant non lu")(e);
    }
  }, [userId, enabled]);

  useEffect(() => {
    if (!VoiceCall) return;
    const native = VoiceCall;
    const onForeground = () => {
      setFullScreenBlocked(!native.canUseFullScreen());
      register();
      checkIncoming();
    };
    setFullScreenBlocked(!native.canUseFullScreen());
    checkIncoming();
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") onForeground();
    });
    return () => sub.remove();
  }, [register, checkIncoming]);

  useEffect(() => {
    if (!VoiceCall || !userId) return;
    const native = VoiceCall;
    const socket = socketService.getSocket();
    const onUpdated = (payload: { data?: object }) => {
      if (payload?.data) native.updateState(JSON.stringify(payload.data)).catch(warn("etat"));
    };
    socket.on("callIncoming", checkIncoming);
    socket.on("callUpdated", onUpdated);
    return () => {
      socket.off("callIncoming", checkIncoming);
      socket.off("callUpdated", onUpdated);
    };
  }, [userId, checkIncoming]);

  const value = useMemo<CallContextValue>(
    () => ({ available: !!VoiceCall && enabled, snapshot, fullScreenBlocked }),
    [enabled, snapshot, fullScreenBlocked],
  );

  return <CallContext.Provider value={value}>{children}</CallContext.Provider>;
};

export function useCalls(): CallContextValue {
  const context = useContext(CallContext);
  if (!context) throw new Error("useCalls doit etre utilise dans CallProvider");
  return context;
}

"use no memo"; // langue a chaud : le React Compiler figerait les textes t() (cf. architecture/i18n.md)
import { useEffect } from "react";
import * as Notifications from "expo-notifications";
import * as Device from "expo-device";
import { AppState, Platform } from "react-native";
import { showToast } from "@/src/services/globalToast";
import { isSupportChatOpen } from "../../support/services/openSupportThread";
import { isChatPush, openChatFromPush } from "../../chat/services/chatNotifications";
import { isChatOpen } from "../../chat/services/openChat";
import { isMissedCallPush } from "../../calls/services/callPage";
import { openOrderContact } from "../../calls/services/openOrderContact";
import { useAuth } from "../../auth/context/AuthContext";
import axios from "axios";
import { Config } from "@/src/api/config";
import { openPage } from "@/src/services/openPage";
import { storage } from "@/src/utils/storage";
import { Users } from "@/src/types";
import { useNotificationContext } from "../context/NotificationContext";
import { pushDataOf } from "../utils/pushData";
import { auth } from "@/src/services/firebase";
import { setPendingPushTap } from "../services/pendingPushTap";
import { getDeviceId } from "../services/deviceId";
import {
  getNotificationPermission,
  requestNotificationPermission,
} from "../services/notificationPermission";
import { t, useLanguage } from "@/src/i18n";

/** Message d'une discussion DEJA a l'ecran (support, livreur <-> client) : rien a montrer. */
const inOpenChat = (data: any): boolean =>
  (data?.type === "Support" && isSupportChatOpen()) || (isChatPush(data) && isChatOpen(data));

Notifications.setNotificationHandler({
  // Push destinée à un AUTRE compte que celui connecté : jamais affichée.
  handleNotification: async (n) => {
    const data = pushDataOf(n.request);
    const me = auth.currentUser?.uid;
    const mine = !data.userId || !me || data.userId === me;
    // App ouverte : jamais de notification SYSTEME (comme WhatsApp) ; la notif s'affiche en
    // bandeau dans l'app (toast global, voir `receivedSub`). Hors de l'app : push systeme.
    const foreground = AppState.currentState === "active";
    return {
      shouldShowAlert: mine && !foreground,
      shouldPlaySound: mine && !inOpenChat(data),
      shouldSetBadge: mine,
      shouldShowBanner: mine && !foreground,
      shouldShowList: mine && !foreground,
    };
  },
});

/** Push touchée → page Notifications + mini sheet de récap (jamais la page cible directement). */
const openFromPush = (data: any) => {
  openPage("/(tabs)/notifications");
  // Push d'un AUTRE compte (changement de compte sur ce téléphone) : rien à ouvrir.
  const me = auth.currentUser?.uid;
  if (data.userId && me && data.userId !== me) return;
  setPendingPushTap({
    id: data.notificationId || `push-${Date.now()}`,
    title: data.title,
    message: data.body || data.message,
    type: data.type,
    audience: data.audience === "merchant" ? "merchant" : data.audience === "client" ? "client" : undefined,
    route: data.route,
    orderId: data.orderId || undefined,
    isRead: true,
    createdAt: new Date().toISOString(),
  });
};

const LAST_TAP_KEY = "last_push_tap";
let lastTap: string | null = null;

/**
 * Un tap = UNE ouverture. Au lancement, le même tap arrive deux fois (écouteur, puis dernière
 * réponse), et Android le rejoue quand l'app fermée est relancée depuis les applications récentes.
 */
const isNewTap = async (id: string | undefined): Promise<boolean> => {
  if (!id) return true;
  if (id === lastTap) return false;
  lastTap = id;
  try {
    if ((await storage.get(LAST_TAP_KEY)) === id) return false;
    await storage.set(LAST_TAP_KEY, id);
  } catch (e) {
    console.warn("[Notifications] dernier tap non gardé", e);
  }
  return true;
};

/** Push touchée, app ouverte, en arrière-plan ou fermée. */
const onPushTapped = async (response: Notifications.NotificationResponse) => {
  const { request } = response.notification;
  if (!(await isNewTap(request.identifier))) return;
  const data = pushDataOf(request);
  // Push d'un AUTRE compte : rien à ouvrir (compte pas encore connu au lancement : la page vérifie).
  const me = auth.currentUser?.uid;
  const mine = !data.userId || !me || data.userId === me;
  if (isChatPush(data)) {
    if (mine) openChatFromPush(data);
    return;
  }
  // Appel manqué : la fiche de la commande, onglet « Contact ». Rappeler est le but du tap.
  if (isMissedCallPush(data)) {
    if (mine) openOrderContact(data.orderId);
    return;
  }
  openFromPush({ title: request.content.title, body: request.content.body, ...data });
};

/**
 * Premier build natif Android qui embarque les sons (res/raw) : versionCode 34
 * (31 à 33 les perdaient au shrink des ressources).
 * iOS : premier build Xcode Cloud avec les .wav dans le projet (après le 84).
 * `expo-application` absent (builds plus anciens) = pas de sons.
 */
const SOUNDS_MIN_BUILD = { android: 34, ios: 85 } as const;
const nativeBuildHasSounds = (): boolean => {
  try {
    const { nativeBuildVersion } = require("expo-application");
    const min = SOUNDS_MIN_BUILD[Platform.OS as "android" | "ios"];
    return !!min && Number(nativeBuildVersion) >= min;
  } catch {
    return false;
  }
};

export const useNotificationSetup = () => {
  useLanguage();
  const { userData, setUserData } = useAuth();
  // refresh n'est plus déclenché automatiquement — seul le pull-to-refresh manuel le déclenche.
  useNotificationContext();

  // Tap sur la notif (app background / foreground)
  useEffect(() => {
    const responseSub = Notifications.addNotificationResponseReceivedListener(onPushTapped);

    // Notif reçue app ouverte : pas de refresh auto (seul le pull-to-refresh le déclenche).
    // Le socket `newNotification` injecte déjà la notif dans le state.
    // Elle s'affiche en bandeau en haut de l'app (toast global), pas en notification systeme.
    const receivedSub = Notifications.addNotificationReceivedListener((n) => {
      const { title, body } = n.request.content;
      const data = pushDataOf(n.request);
      const me = auth.currentUser?.uid;
      if (data.userId && me && data.userId !== me) return;
      if (AppState.currentState !== "active" || inOpenChat(data)) return;
      const text = [title, body].filter(Boolean).join(" : ");
      if (text) showToast(text, "info", 4000);
    });

    // Note: avec APNs direct (iOS) + FCM direct (Android), expo-notifications
    // gère déjà le foreground via addNotificationReceivedListener.
    // Pas besoin d'un listener supplémentaire.

    // App killed → tap sur notif → routing initial
    (async () => {
      try {
        const last = await Notifications.getLastNotificationResponseAsync();
        if (last) await onPushTapped(last);
      } catch { }
    })();

    return () => {
      responseSub.remove();
      receivedSub.remove();
    };
  }, []);

  /**
   * @param prompt false = aucune popup systeme : le jeton n'est lu que si la
   *   permission est deja accordee (voir `setup`).
   */
  const registerForPushNotificationsAsync = async (prompt: boolean) => {
    if (!Device.isDevice && Platform.OS !== "android") {
      console.log("Must use physical device for Push Notifications");
      return null;
    }

    const finalStatus = prompt
      ? await requestNotificationPermission()
      : (await getNotificationPermission()).status;
    if (finalStatus !== "granted") {
      console.log("Failed to get push token for push notification!");
      return null;
    }

    let token: string | null = null;
    const expoPushEnabled = process.env.EXPO_PUBLIC_USE_EXPO_PUSH === "true";

    try {
      // Token natif : FCM sur Android, APNs hex brut sur iOS.
      // Le backend route selon le `platform` envoyé avec le token.
      token = (await Notifications.getDevicePushTokenAsync()).data;
      console.log(`✅ [Notifications] Native ${Platform.OS} token:`, token);
    } catch (e) {
      if (!expoPushEnabled) {
        console.warn("Native push token unavailable:", (e as Error).message);
      } else {
        console.warn("Native push token unavailable, fallback to Expo:", (e as Error).message);
        try {
          const projectId = process.env.EXPO_PUBLIC_EAS_PROJECT_ID ?? (require("@/app.json").expo?.extra?.eas?.projectId ?? undefined);
          token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
          console.log("Expo Push Token (fallback):", token);
        } catch (e2) {
          console.error("Tous les fallbacks ont échoué:", (e2 as Error).message);
        }
      }
    }

    if (Platform.OS === "android") {
      // Un canal par son (le son d'un canal Android est fige a sa creation).
      // Ids et fichiers = `soundFor()` du backend (helpers/notificationSound.js).
      // Doc : architecture/notifications.md (« Sons »).
      const channels: [string, string][] = [
        ["yaammoo_order", t("Nouvelles commandes")],
        ["yaammoo_success", t("Commandes et paiements")],
        ["yaammoo_alert", t("Annulations")],
        ["yaammoo_message", t("Messages")],
      ];
      // Le son d'un canal est fige a sa creation : le creer sur un build natif
      // SANS les .wav le laisse au son par defaut pour toujours. On ne cree
      // donc ces canaux que sur un build qui embarque les sons.
      const withSounds = nativeBuildHasSounds();
      for (const [id, name] of withSounds ? channels : []) {
        Notifications.setNotificationChannelAsync(id, {
          name,
          importance: Notifications.AndroidImportance.MAX,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: "#FF231F7C",
          sound: `${id}.wav`,
        });
      }
      // Ancien canal unique, garde pour les push envoyees avant la mise a jour.
      Notifications.setNotificationChannelAsync("high_priority_channel", {
        name: t("Notifications importantes"),
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: "#FF231F7C",
      });
    }

    return token;
  };

  const syncToken = async (token: string) => {
    if (!userData) return;
    const platform: "ios" | "android" = Platform.OS === "ios" ? "ios" : "android";
    const deviceId = await getDeviceId();
    const idToken = await auth.currentUser?.getIdToken();

    console.log(`📤 [NOTIFICATIONS] push-token/add (${platform}, device=${deviceId.substring(0, 8)}...)`);
    await axios.post(
      `${Config.apiUrl}/user/push-token/add`,
      { token, platform, deviceId },
      {
        headers: {
          Authorization: `Bearer ${idToken}`,
          "ngrok-skip-browser-warning": "true",
          "Content-Type": "application/json",
        },
      },
    );

    // Mise à jour locale pour éviter les re-sync inutiles
    const existing = ((userData as any).pushTokens as Array<{ token: string; platform: string; deviceId: string }> | undefined) || [];
    const filtered = existing.filter((e) => e?.deviceId !== deviceId);
    const nextTokens = [...filtered, { token, platform, deviceId, lastSeen: new Date().toISOString() }];
    const updated: Users = { ...(userData as any), pushTokens: nextTokens };
    setUserData(updated);
    await storage.set("user_data", updated);
  };

  /**
   * Jeton push de l'appareil → base (`POST /user/push-token/add`).
   * @param opts.prompt popup systeme autorisee si la permission n'est pas
   *   encore tranchee. Par defaut : oui (switch des Settings) ; jamais a la
   *   connexion ni apres l'onboarding (`app/_layout`) : seule l'etape
   *   « Notifications » de l'onboarding pose la question.
   */
  const setup = async (opts: { prompt?: boolean } = {}) => {
    if (!userData) return;
    const prompt = opts.prompt ?? true;

    // Tenter de renvoyer un token précédemment échoué
    const unsentToken = await storage.get("unsentFcmToken");
    if (unsentToken) {
      try {
        await syncToken(unsentToken);
        await storage.remove("unsentFcmToken");
      } catch (e) {
        console.warn("Retry sync token failed");
      }
    }

    const token = await registerForPushNotificationsAsync(prompt);
    if (!token) return;

    const existing = ((userData as any).pushTokens as Array<{ token: string; deviceId: string }> | undefined) || [];
    const deviceId = await getDeviceId();
    const alreadySynced = existing.some((e) => e?.deviceId === deviceId && e?.token === token);
    if (alreadySynced) return;

    try {
      await syncToken(token);
    } catch (error) {
      console.error("Error syncing push token:", error);
      await storage.set("unsentFcmToken", token);
    }
  };

  return { setup };
};

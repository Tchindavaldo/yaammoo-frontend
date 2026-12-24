import "@/src/services/webTitleFix";
import { trackQr } from "@/src/features/search/utils/qrLinkTelemetry";
import { useAppFont } from "@/src/theme/appFont";
import {
  DefaultTheme,
  ThemeProvider,
} from "expo-router/react-navigation";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { LogBox, Platform } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import "react-native-reanimated";

import { AuthProvider, useAuth } from "@/src/features/auth/context/AuthContext";
import { OrderProvider } from "@/src/features/orders/context/OrderContext";
import { MerchantProvider } from "@/src/features/merchant/context/MerchantContext";
import { MerchantModeProvider } from "@/src/features/merchant/context/MerchantModeContext";
import { DriverProvider } from "@/src/features/driver/context/DriverContext";
import { WalletProvider } from "@/src/features/wallet/context/WalletContext";
import { MerchantWalletProvider } from "@/src/features/merchant/context/MerchantWalletContext";
import { FastFoodProvider } from "@/src/features/restaurants/context/FastFoodContext";
import { BonusProvider } from "@/src/features/bonus/context/BonusContext";
import { NotificationProvider } from "@/src/features/notifications/context/NotificationContext";
import { ChatProvider } from "@/src/features/chat/context/ChatContext";
import { CallProvider } from "@/src/features/calls/context/CallContext";
import { CallBar } from "@/src/features/calls/components/CallBar";
import {
  AuthGateProvider,
  useAuthGate,
} from "@/src/features/auth/context/AuthGateContext";
import {
  AppVersionProvider,
  useAppVersion,
} from "@/src/features/appVersion/context/AppVersionContext";
import { useSocketAccount } from "@/src/services/useSocketAccount";
import { useSocketEvents } from "@/src/services/useSocketEvents";
import { useAnalytics } from "@/src/services/analytics/useAnalytics";
import { useOtaUpdates } from "@/src/services/useOtaUpdates";
import { useNotificationSetup } from "@/src/features/notifications/hooks/useNotificationSetup";
import { useUserLocationSync } from "@/src/features/location/hooks/useUserLocationSync";
import { onNotificationPermissionGranted } from "@/src/features/notifications/services/notificationPermission";
import { OnboardingGate } from "@/src/features/onboarding/components/OnboardingGate";
import { useEffect, useRef, useState } from "react";
import * as SplashScreen from "expo-splash-screen";
import { isSplashHidden, onSplashHidden, rearmSplash } from "@/src/hooks/useHideSplash";
import { OfflineBanner } from "@/src/components/OfflineBanner";
import { GlobalToastHost } from "@/src/components/GlobalToastHost";
import { OtaUpdateCard } from "@/src/features/appVersion/components/OtaUpdateCard";
import { LocationDisclosureModal } from "@/src/features/location/components/LocationDisclosureModal";
import { initSentry, wrapWithSentry } from "@/src/services/sentry";
import { setupHttp } from "@/src/api/setupHttp";
import { prefetchBonusBackground } from "@/src/features/bonus/components/BonusPageBackground";
import ForceUpdateScreen from "@/src/features/appVersion/components/ForceUpdateScreen";

// Initialise le crash reporting le plus tôt possible (avant tout rendu),
// pour capturer aussi les crashs au démarrage. No-op tant que le DSN est vide.
initSentry();

// Configure les headers HTTP globaux (x-app-version, etc.) AVANT toute requête.
setupHttp();

// Le splash natif reste affiché tant qu'on ne l'a pas explicitement caché.
SplashScreen.preventAutoHideAsync();

// Décode le fond de la page Bonus pendant le splash : sans ça, sa première
// ouverture peint une frame vide le temps que le bitmap soit prêt.
prefetchBonusBackground();

// Masque les notifications LogBox (toast d'erreur en bas) en dev.
LogBox.ignoreAllLogs();

export const unstable_settings = {
  anchor: "(tabs)",
};

/**
 * Delai avant la demande de permission notifications au login. La popup native
 * gele le thread UI : declenchee trop tot, elle fige l'animation de fermeture
 * de la sheet d'auth. Android est plus lent a terminer la transition, d'ou une
 * marge superieure (constate sur emulateur ET sur appareil reel).
 */
const NOTIF_SETUP_DELAY_MS = Platform.OS === "android" ? 900 : 600;

function AppContent() {
  // Avant le 1er rendu : re-arme le splash si l'activite Android a ete recreee
  // (JS vivant) — sinon l'ecran (auth) apparait avant la home. Cf. rearmSplash.
  useState(rearmSplash);
  // Mises a jour OTA (JS/assets). Complementaire de `useAppVersion` ci-dessous,
  // qui couvre les versions NATIVES : celles-la exigent un passage par le store
  // et ne peuvent pas etre livrees par `expo-updates`.
  useOtaUpdates();
  const { user, userData, loading, isSignedIn } = useAuth();
  // Invite ayant touche « Explorer sans compte » sur l'ecran d'accueil.
  const { guestBrowsing } = useAuthGate();
  // `checked` passe a true des que le backend a repondu OU a echoue — on ne
  // reste donc jamais bloque sur le splash si le serveur est injoignable.
  // On attend ce verdict avant d'entrer dans l'app : sans ca, le Stack se
  // montait, la home cachait le splash, puis `forceUpdate` basculait a true →
  // le Stack etait demonte et remplace par l'ecran de blocage, laissant une
  // frame blanche (constate sur Android, ou la reponse arrive apres le 1er rendu).
  const { forceUpdate, updateAvailable, checked: versionChecked } = useAppVersion();
  // « Plus tard » : vaut pour la session, on ne re-propose pas a chaque rendu.
  const [updateDismissed, setUpdateDismissed] = useState(false);
  // uid pour lequel le setup notif a déjà été fait (null = aucun). On mémorise
  // l'uid (et pas juste un booléen) pour re-déclencher le setup à CHAQUE nouvelle
  // connexion : reconnexion du même user OU changement de compte, sans fermer
  // l'app. Un simple ref booléen restait true après logout → le 2e login ne
  // relançait jamais le get token push / la synchro des états.
  const notifSetupUid = useRef<string | null>(null);

  // Avant `useSocketEvents` : ferme la connexion de l'ancien compte, qu'il rouvre.
  useSocketAccount();
  useSocketEvents();
  // Statistiques d'usage (sessions, ecrans, file d'envoi) : voir analytics.md.
  useAnalytics();
  const { setup: setupNotifications } = useNotificationSetup();

  // Connecté = profil en cache (prime sur tout), confirmé ensuite par Firebase.
  // Localisation : envoyée APRÈS la synchro des notifications (enchaînée dans
  // l'effet ci-dessous), puis au retour au premier plan. Jamais de popup ici.
  const { capture: captureLocation } = useUserLocationSync(isSignedIn);
  // L'auth est résolue quand Firebase a fini de répondre (loading false).
  const authResolved = !loading;

  // Destination apres le splash, qui n'attend QUE le verdict de version
  // (`versionChecked`) — plus le catalogue : la home charge ses boutiques a
  // son arrivee (`useActivateFastFoods`, layout des onglets) et a son loader.
  //   - connecte            → home ;
  //   - non connecte        → ecran d'accueil (bonhomme), a CHAQUE lancement ;
  //   - « Explorer sans compte » touche → home en invite (Apple 5.1.1(v)), les
  //     actions liees a un compte ouvrant la sheet d'auth via AuthGate.
  //
  // ⚠️ Invite → connecte (login via la sheet, home affichee) : `guestBrowsing`
  // reste vrai jusqu'a ce que `isSignedIn` le soit, donc (tabs) ne se demonte
  // jamais pendant la re-verification du profil (pas de flash de l'accueil).
  // A la deconnexion, `guestBrowsing` a ete remis a faux a la connexion : on
  // revient bien a l'accueil.
  const canEnterApp = versionChecked && (isSignedIn || guestBrowsing);

  // Animation de bascule de groupe (auth ↔ tabs) :
  // - Au BOOT, on est monté directement dans le groupe cible pendant que le
  //   splash natif couvre l'écran. Aucune transition visible n'est souhaitée :
  //   un fondu ferait apparaître la cible par-dessus l'écran masqué → flash.
  // - APRÈS le boot (le splash s'est caché une fois), tout changement de groupe
  //   est une vraie transition utilisateur (login → home, logout → auth) : fade.
  // On suit le groupe affiché ; le fade ne s'active QUE pour un changement de
  // groupe survenant après que le splash a disparu.
  const [splashGone, setSplashGone] = useState(isSplashHidden);
  useEffect(() => onSplashHidden(() => setSplashGone(true)), []);
  const prevGroupRef = useRef<"tabs" | "auth" | null>(null);
  const currentGroup = canEnterApp ? "tabs" : "auth";
  const groupChanged =
    prevGroupRef.current !== null && prevGroupRef.current !== currentGroup;
  prevGroupRef.current = currentGroup;
  const screenAnimation = splashGone && groupChanged ? "fade" : "none";
  useEffect(() => {
    trackQr("root-group", { currentGroup, loading, isSignedIn, versionChecked, splashGone });
  }, [currentGroup, loading, isSignedIn, versionChecked, splashGone]);

  // Setup notifications (get token push + synchro états) après connexion.
  // Se rejoue à chaque nouvelle connexion : on compare l'uid connecté au dernier
  // uid pour lequel le setup a tourné. Au logout, isSignedIn repasse false → on
  // remet notifSetupUid à null pour que le prochain login le relance.
  useEffect(() => {
    // ⚠️ `userData` est une condition d'ENTREE, pas un detail : `setup()` sort
    // immediatement sur `if (!userData) return`. Declenche avant que le profil
    // soit charge, il ne demandait jamais la permission — tout en marquant le
    // garde comme fait, ce qui rendait l'oubli definitif pour la session.
    if (isSignedIn && user && userData && notifSetupUid.current !== user.uid) {
      // Differe : au login, `isSignedIn` bascule pendant que la sheet d'auth est
      // encore en train de redescendre. La demande de permission ouvre une
      // popup native qui bloque le thread UI — l'animation se figeait a
      // mi-course et ne reprenait qu'apres validation (constate sur Android).
      // On laisse la transition se terminer avant de la declencher.
      //
      // ⚠️ Le garde `notifSetupUid` est pose DANS le timer, pas avant : le
      // cleanup annule le timer a chaque re-rendu de l'effet (et il y en a
      // plusieurs juste apres le login, `user` changeant de reference). Pose
      // trop tot, il restait marque alors que le setup n'avait jamais tourne →
      // la permission n'etait plus jamais demandee.
      const t = setTimeout(() => {
        notifSetupUid.current = user.uid;
        // Les autorisations sont demandees par l'onboarding (qui revient a
        // chaque ouverture tant qu'il en manque une) : la connexion ne fait
        // que SYNCHRONISER (jeton push, position), sans aucune popup systeme.
        setupNotifications({ prompt: false })
          .catch((error) => {
            console.error("Erreur lors de l'initialisation des notifications:", error);
          })
          .finally(() => void captureLocation("login"));
      }, NOTIF_SETUP_DELAY_MS);
      return () => clearTimeout(t);
    }
    if (!isSignedIn) {
      notifSetupUid.current = null;
    }
  }, [isSignedIn, user, userData, setupNotifications, captureLocation]);

  // Notifications accordees depuis l'onboarding (popup, ou retour des
  // reglages) alors qu'un compte est connecte : jeton push enregistre tout de
  // suite, sans attendre la prochaine connexion.
  useEffect(() => {
    if (!isSignedIn) return;
    return onNotificationPermissionGranted(() => {
      setupNotifications({ prompt: false }).catch((error) => {
        console.error("Erreur lors de l'enregistrement du jeton push:", error);
      });
    });
  }, [isSignedIn, setupNotifications]);

  // Écran de mise à jour — UN SEUL, pour les deux cas :
  //   `forceUpdate`     → version sous le minimum, aucune issue.
  //   `updateAvailable` → nouvelle version dispo, bouton « Plus tard » en plus.
  // Même écran, même emplacement : il remplace le Stack, donc on arrive dessus
  // DIRECTEMENT après le splash, sans passer par la home. `mandatory` ne change
  // que le texte et la présence du bouton.
  // « Plus tard » ne retire l'ecran qu'une fois l'auth tranchee : la bonne
  // destination (home si connecte, accueil sinon) est alors connue, rien ne
  // s'affiche puis se remplace. Verrou pose une fois pour la session : la
  // re-verification du profil au login (`loading` repasse a vrai) ne doit pas
  // faire revenir l'ecran de mise a jour.
  const dismissHonoredRef = useRef(false);
  if (updateDismissed && authResolved) dismissHonoredRef.current = true;
  const showUpdate =
    forceUpdate || (updateAvailable && !dismissHonoredRef.current);

  // Le splash natif est normalement caché depuis un écran du <Stack> via
  // `onLayout` (useHideSplash). Ici le Stack n'est PAS monté → le splash
  // resterait figé par-dessus. On le cache donc explicitement, le temps que
  // l'écran de mise à jour soit peint.
  useEffect(() => {
    if (!showUpdate || isSplashHidden()) return;
    requestAnimationFrame(() => {
      SplashScreen.hideAsync().catch(() => {});
    });
  }, [showUpdate]);

  if (showUpdate) {
    return (
      <ThemeProvider value={DefaultTheme}>
        <ForceUpdateScreen
          mandatory={forceUpdate}
          onDismiss={() => setUpdateDismissed(true)}
        />
      </ThemeProvider>
    );
  }

  return (
    <ThemeProvider value={DefaultTheme}>
      <Stack screenOptions={{ headerShown: false }}>
        {/* Tant que l'auth n'est pas résolue, aucun groupe n'est monté : le splash
            natif couvre l'écran. On ne monte le bon groupe qu'une fois l'état connu.
            screenAnimation = "none" sous le splash (boot), "fade" ensuite. */}
        <Stack.Protected guard={canEnterApp}>
          <Stack.Screen name="(tabs)" options={{ animation: screenAnimation }} />
          {/* Pages entieres de Settings → Boutique : hors (tabs), donc sans navbar. */}
          <Stack.Screen name="shop" options={{ animation: "slide_from_right" }} />
          <Stack.Screen name="account" options={{ animation: "slide_from_right" }} />
          {/* Discussion livreur <-> client d'une commande (onglet Contact, notification). */}
          <Stack.Screen name="chat/[orderId]" options={{ animation: "slide_from_right" }} />
          {/* Page d'appel d'une livraison (lien WhatsApp, notification « Appel manque »). */}
          <Stack.Screen name="call/[orderId]" options={{ animation: "slide_from_right" }} />
          {/* Recherche plats / boutiques, ouverte par la loupe du header du home. */}
          {/* Sans animation sous le splash (ouverture a froid par QR) : le slide laissait voir la page d'auth qui part dessous. */}
          <Stack.Screen name="search" options={{ animation: splashGone ? "slide_from_right" : "none" }} />
        </Stack.Protected>
        {/* (auth) reste monté tant que (tabs) n'est PAS prêt (canEnterApp false).
            On NE met PAS authResolved ici : sinon, pendant la re-vérification auth
            au login (loading=true → authResolved=false), les deux guards seraient
            faux en même temps → écran blanc.
            Non connecté, l'écran d'accueil EST la destination : il lève
            lui-même le splash, mais seulement une fois l'auth tranchée et la
            version vérifiée (sinon un connecté le verrait passer avant la
            home). Connecté, c'est la home qui lève le splash. */}
        <Stack.Protected guard={!canEnterApp}>
          {/* Vers (auth) : "none" au boot (sous splash), "fade" sur déconnexion
              (transition douce vers le login). */}
          <Stack.Screen name="(auth)" options={{ animation: screenAnimation }} />
        </Stack.Protected>
      </Stack>
      {/* Onboarding PAR-DESSUS l'app, a chaque ouverture : chaque autorisation
          non accordee (conditions, notifications, localisation) revient dans
          son etape, connecte ou non (architecture/onboarding.md). */}
      <OnboardingGate />
    </ThemeProvider>
  );
}

function RootLayout() {
  // Police du theme (OTA, voir src/theme/fonts.ts) : chargee sous le splash,
  // avant le premier texte peint.
  const fontReady = useAppFont();
  if (!fontReady) return null;
  return (
    // ⚠️ OBLIGATOIRE des qu'un composant de `react-native-gesture-handler` est
    // utilise (carrousel de la banniere) : sans cette racine, ses gestes sont
    // silencieusement inertes sur Android.
    <GestureHandlerRootView style={{ flex: 1 }}>
    <AuthProvider>
      <MerchantModeProvider>
      <OrderProvider>
        <NotificationProvider>
        <ChatProvider>
        <CallProvider>
          <StatusBar style="dark" />
          <MerchantProvider>
            <DriverProvider>
              <MerchantWalletProvider>
                <WalletProvider>
                  <FastFoodProvider>
                    <BonusProvider>
                      <AuthGateProvider>
                        <AppVersionProvider>
                          <AppContent />
                          {/* Hors de <AppContent> : le bandeau doit rester
                              visible quel que soit l'ecran affiche. */}
                          <OfflineBanner />
                          {/* Appel en cours, son ecran reduit : un tap y ramene. */}
                          <CallBar />
                          <OtaUpdateCard />
                          {/* Divulgation avant toute popup de localisation
                              (Android, Google Play). */}
                          <LocationDisclosureModal />
                          {/* Toast global (`showToast`) : en dernier, premier plan. */}
                          <GlobalToastHost />
                        </AppVersionProvider>
                      </AuthGateProvider>
                    </BonusProvider>
                  </FastFoodProvider>
                </WalletProvider>
              </MerchantWalletProvider>
            </DriverProvider>
          </MerchantProvider>
        </CallProvider>
        </ChatProvider>
        </NotificationProvider>
      </OrderProvider>
      </MerchantModeProvider>
    </AuthProvider>
    </GestureHandlerRootView>
  );
}

// wrapWithSentry active la capture native + le suivi des touches avant le crash.
export default wrapWithSentry(RootLayout);

import { useCallback, useRef } from "react";
import * as SplashScreen from "expo-splash-screen";
import { trackQr } from "@/src/features/search/utils/qrLinkTelemetry";
import { trackSplashHidden } from "@/src/services/netTelemetry";

// Vrai une fois que le splash natif a été caché (1re fois). Sert à savoir si on
// est encore "sous le splash" (boot) : tant que c'est faux, les bascules de
// groupe de navigation se font sous le splash et ne doivent PAS être animées.
let splashHidden = false;
export const isSplashHidden = () => splashHidden;

// Abonnés notifiés une fois quand le splash se cache (pour re-render réactif).
const splashListeners = new Set<() => void>();
export const onSplashHidden = (cb: () => void) => {
  if (splashHidden) {
    cb();
    return () => {};
  }
  splashListeners.add(cb);
  return () => splashListeners.delete(cb);
};

/** Splash leve sans `useHideSplash` (repli du lien QR, `app/(tabs)/_layout.tsx`) : les abonnes doivent le savoir aussi. */
export const noteSplashHidden = () => {
  splashHidden = true;
  splashListeners.forEach((cb) => cb());
  splashListeners.clear();
};

/**
 * Reouverture Android a chaud : l'activite est recreee mais le runtime JS
 * survit. Le module ne se re-execute pas → `preventAutoHideAsync` n'est pas
 * rappele et `splashHidden` reste vrai : le splash disparait seul et l'ecran
 * (auth) transitoire devient visible avant la home. A appeler au montage de la
 * racine : on re-arme le splash pour que seule la home le leve, comme au boot.
 */
export function rearmSplash() {
  if (!splashHidden) return;
  splashHidden = false;
  SplashScreen.preventAutoHideAsync().catch(() => {});
}

/**
 * Cache le splash natif UNE SEULE FOIS, depuis l'écran de destination, via son
 * `onLayout`. Garantit que l'écran cible (home / login) est réellement monté et
 * peint avant que le splash disparaisse → aucune page blanche intermédiaire.
 *
 * Usage :
 *   const onLayoutRootView = useHideSplash();
 *   return <View onLayout={onLayoutRootView} style={{ flex: 1 }}>...</View>;
 */
export function useHideSplash() {
  const hidden = useRef(false);

  return useCallback(() => {
    if (hidden.current) return;
    hidden.current = true;
    // Laisse une frame supplémentaire pour que le contenu soit dessiné, puis cache.
    requestAnimationFrame(() => {
      trackQr("splash-hidden");
      splashHidden = true;
      SplashScreen.hideAsync().catch(() => {});
      trackSplashHidden();
      splashListeners.forEach((cb) => cb());
      splashListeners.clear();
    });
  }, []);
}

import { useEffect, useState } from "react";
import { useAuth } from "@/src/features/auth/context/AuthContext";
import { onSplashHidden } from "./useHideSplash";

/**
 * Compte connecte, une fois l'app A L'ECRAN et la session confirmee par Firebase ;
 * `null` avant.
 *
 * Sous le splash, rien ne part sur internet sauf la verification de version. Ce qui
 * travaille en arriere-plan pour le compte (preuve du socket, chat, appels) attend
 * donc ce signal. Le profil en cache, lui, s'affiche avant que Firebase ait rendu la
 * session : une requete partie a ce moment n'aurait pas de jeton (401).
 */
export function useOnlineAccount(): string | null {
  const { user, userData } = useAuth();
  // Jamais `isSplashHidden` en valeur initiale : au remontage d'Android, le splash est
  // re-arme pendant le premier rendu (`rearmSplash`), apres la lecture de cet etat.
  const [splashGone, setSplashGone] = useState(false);

  useEffect(() => {
    const stop = onSplashHidden(() => setSplashGone(true));
    return () => {
      stop();
    };
  }, []);

  const userId = userData?.uid ?? null;
  return splashGone && userId && user?.uid === userId ? userId : null;
}

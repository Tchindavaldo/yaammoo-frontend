import { useEffect, useRef } from "react";
import { AppState, Linking } from "react-native";

/**
 * Etape en mode `settings` (autorisation refusee definitivement) : le bouton
 * ouvre les reglages du telephone ; au retour dans l'app, la permission est
 * relue et, si elle est accordee, l'etape passe d'elle-meme a la suivante.
 *
 * @param refresh relit la permission et previent ses abonnes ; true = accordee.
 * @param onGranted etape suivante.
 * @param enabled false en mode `ask` (la popup systeme suffit).
 * @returns l'action du bouton « Ouvrir les reglages ».
 */
export function usePermissionFromSettings(
  refresh: () => Promise<boolean>,
  onGranted: () => void,
  enabled: boolean,
) {
  // Derniers callbacks sans re-abonner l'ecoute a chaque rendu.
  const refreshRef = useRef(refresh);
  const grantedRef = useRef(onGranted);
  useEffect(() => {
    refreshRef.current = refresh;
    grantedRef.current = onGranted;
  });
  const done = useRef(false);

  useEffect(() => {
    if (!enabled) return;
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active" || done.current) return;
      refreshRef
        .current()
        .then((granted) => {
          if (!granted || done.current) return;
          done.current = true;
          grantedRef.current();
        })
        .catch(() => {});
    });
    return () => sub.remove();
  }, [enabled]);

  return () => {
    Linking.openSettings().catch((error) =>
      console.warn("Ouverture des reglages impossible:", error),
    );
  };
}

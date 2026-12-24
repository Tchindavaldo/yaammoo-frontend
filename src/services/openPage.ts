import { router, type Href } from "expo-router";

/**
 * Ouvre une page depuis l'EXTERIEUR de l'app (notification touchee, lien).
 * App fermee : les pages n'existent qu'une fois la version verifiee et le compte
 * connu (`canEnterApp`, app/_layout). La demande attend alors les onglets, qui
 * l'ouvrent par-dessus le home en se montant.
 */
let ready = false;
let waiting: Href | null = null;

export function openPage(href: Href): void {
  if (ready) router.push(href);
  else waiting = href;
}

/** Onglets montes (app/(tabs)/_layout). Rend la fonction a appeler au demontage. */
export function onPagesReady(): () => void {
  ready = true;
  if (waiting) router.push(waiting);
  waiting = null;
  return () => {
    ready = false;
  };
}

import { router, type Href } from "expo-router";
import { closeSheets } from "./openSheets";

/**
 * Ouvre une page depuis l'EXTERIEUR de l'app (notification touchee, lien).
 * App fermee : les pages n'existent qu'une fois la version verifiee et le compte
 * connu (`canEnterApp`, app/_layout). La demande attend alors les onglets, qui
 * l'ouvrent par-dessus le home en se montant.
 */
let ready = false;
let waiting: Href | null = null;

function go(href: Href): void {
  closeSheets();
  const path = typeof href === "string" ? href : href.pathname;
  // Onglet demande depuis une page ouverte par-dessus : on REVIENT aux onglets deja la. Un `push`
  // en empilerait une seconde copie complete, dont les fiches s'ouvriraient en double.
  if (path.startsWith("/(tabs)") && router.canDismiss()) router.dismissTo(href);
  // Discussion, appel : une page par conversation.
  else if (/^\/(chat|call)\//.test(path)) router.push(href);
  // Page deja a l'ecran : reprise avec sa nouvelle demande, jamais empilee sur elle-meme.
  else router.navigate(href);
}

export function openPage(href: Href): void {
  if (ready) go(href);
  else waiting = href;
}

/** Onglets montes (app/(tabs)/_layout). Rend la fonction a appeler au demontage. */
export function onPagesReady(): () => void {
  ready = true;
  if (waiting) go(waiting);
  waiting = null;
  return () => {
    ready = false;
  };
}

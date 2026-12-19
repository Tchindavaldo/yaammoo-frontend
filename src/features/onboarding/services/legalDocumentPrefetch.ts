import {
  fetchLegalDocument,
  LegalDocument,
} from "@/src/features/legal/services/legalService";
import { onNetworkRestored } from "@/src/services/network";

/**
 * Texte des conditions pour l'etape « Conditions » de l'onboarding (la
 * derniere). Jamais sous le splash : le chargement part a l'affichage de la
 * PREMIERE etape et chaque etape suivante le relance s'il a echoue
 * (`OnboardingFlow`), l'etape des conditions comprise (3 niveaux de
 * rattrapage). Echec : nouvel essai aussi au retour du reseau
 * (`onNetworkRestored`). Hors `LegalContext`, qui exige un compte.
 */
export type LegalDocumentState = {
  document: LegalDocument | null;
  /** Dernier essai echoue, aucun en cours. */
  failed: boolean;
};

let state: LegalDocumentState = { document: null, failed: false };
let inflight = false;
let offRestore: (() => void) | null = null;
const listeners = new Set<(s: LegalDocumentState) => void>();

const set = (next: LegalDocumentState) => {
  state = next;
  listeners.forEach((l) => l(state));
};

const stopWatchingNetwork = () => {
  offRestore?.();
  offRestore = null;
};

/** Lance le chargement (sans effet si deja charge ou en cours). */
export const prefetchLegalDocument = () => {
  if (state.document || inflight) return;
  inflight = true;
  if (state.failed) set({ document: null, failed: false });
  fetchLegalDocument()
    .then((document) => {
      stopWatchingNetwork();
      set({ document, failed: false });
    })
    .catch(() => {
      set({ document: null, failed: true });
      if (!offRestore) offRestore = onNetworkRestored(prefetchLegalDocument);
    })
    .finally(() => {
      inflight = false;
    });
};

export const getLegalDocumentState = () => state;

export const onLegalDocumentState = (l: (s: LegalDocumentState) => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

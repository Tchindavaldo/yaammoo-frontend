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
 * (`onNetworkRestored`), et a la demande (bouton « oeil » de l'etape).
 * Hors `LegalContext`, qui exige un compte.
 */
export type LegalDocumentState = {
  document: LegalDocument | null;
  /** Dernier essai echoue, aucun en cours. */
  failed: boolean;
};

let state: LegalDocumentState = { document: null, failed: false };
let current: Promise<LegalDocument | null> | null = null;
let offRestore: (() => void) | null = null;
const listeners = new Set<(s: LegalDocumentState) => void>();

const set = (next: LegalDocumentState) => {
  state = next;
  listeners.forEach((l) => l(state));
};

/**
 * Charge le texte (ou rejoint le chargement en cours) et le renvoie ; null
 * si le serveur est injoignable. Deja charge : renvoye tout de suite.
 */
export const loadLegalDocument = (): Promise<LegalDocument | null> => {
  if (state.document) return Promise.resolve(state.document);
  if (current) return current;
  if (state.failed) set({ document: null, failed: false });
  current = fetchLegalDocument()
    .then((document) => {
      offRestore?.();
      offRestore = null;
      set({ document, failed: false });
      return document;
    })
    .catch(() => {
      set({ document: null, failed: true });
      if (!offRestore) offRestore = onNetworkRestored(prefetchLegalDocument);
      return null;
    })
    .finally(() => {
      current = null;
    });
  return current;
};

/** Lance le chargement sans attendre (sans effet si deja charge ou en cours). */
export const prefetchLegalDocument = () => {
  void loadLegalDocument();
};

export const getLegalDocumentState = () => state;

export const onLegalDocumentState = (l: (s: LegalDocumentState) => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

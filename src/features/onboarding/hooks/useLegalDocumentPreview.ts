import { useEffect, useState } from "react";
import {
  getLegalDocumentState,
  loadLegalDocument,
  onLegalDocumentState,
  prefetchLegalDocument,
} from "../services/legalDocumentPrefetch";

/**
 * Texte des conditions en vigueur AVANT connexion (`GET /legal/current` est
 * public), lu dans le chargement de l'onboarding (`legalDocumentPrefetch`),
 * lance des la premiere etape : deja la en general quand l'etape s'affiche,
 * recharge tout seul au retour du reseau. Le montage de l'etape relance un
 * chargement echoue ; `load` le relance a la demande (bouton « oeil ») et
 * renvoie le texte, ou null.
 */
export function useLegalDocumentPreview() {
  const [state, setState] = useState(getLegalDocumentState);

  useEffect(() => {
    const off = onLegalDocumentState(setState);
    // Pas encore lance (ou echoue avant le montage) : maintenant.
    prefetchLegalDocument();
    return off;
  }, []);

  return {
    document: state.document,
    failed: state.failed && !state.document,
    load: loadLegalDocument,
  };
}

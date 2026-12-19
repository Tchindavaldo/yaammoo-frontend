import { useCallback, useEffect, useState } from "react";
import {
  fetchLegalDocument,
  LegalDocument,
} from "@/src/features/legal/services/legalService";

/**
 * Texte des conditions en vigueur AVANT connexion (`GET /legal/current` est
 * public). Hors `LegalContext`, qui n'existe que pour un compte connecte.
 * `retry` relance apres un echec (hors connexion, serveur qui demarre).
 */
export function useLegalDocumentPreview() {
  const [document, setDocument] = useState<LegalDocument | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setFailed(false);
    fetchLegalDocument()
      .then((doc) => {
        if (!cancelled) setDocument(doc);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  return { document, failed: failed && !document, retry };
}

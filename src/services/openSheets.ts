import { useEffect, useRef } from "react";

/**
 * Fiches (Modal) a refermer quand une page s'ouvre depuis l'EXTERIEUR (notification, lien) : la
 * page s'ouvrirait dessous, et iOS refuse une seconde Modal tant que la premiere est affichee (il
 * reste alors une vue invisible qui bloque la page). `openPage` les referme toutes.
 */
const opened = new Set<() => void>();

export function closeSheets(): void {
  opened.forEach((close) => close());
}

/** Attente avant d'ouvrir une fiche sur la page d'arrivee : ancienne fiche retiree, page en place. */
export const SHEET_AFTER_PAGE_MS = 450;

/** Fiche refermee par `close` des qu'une page est demandee de l'exterieur. */
export function useSheetToClose(open: boolean, close: () => void): void {
  const latest = useRef(close);
  useEffect(() => {
    latest.current = close;
  });
  useEffect(() => {
    if (!open) return;
    const run = () => latest.current();
    opened.add(run);
    return () => {
      opened.delete(run);
    };
  }, [open]);
}

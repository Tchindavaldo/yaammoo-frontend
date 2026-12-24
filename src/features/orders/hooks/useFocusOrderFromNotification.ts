import { useEffect, useRef } from "react";
import { SHEET_AFTER_PAGE_MS } from "@/src/services/openSheets";
import { Commande } from "@/src/types";

type Status = "pending" | "active" | "finished" | "delivered";

/**
 * Commande demandée par une notification ou un lien (`/(tabs)/orders?orderId=`) : la retrouve
 * dans les listes par statut et appelle `open` avec son statut RÉEL (la route du push peut être
 * en retard sur l'état de la commande). Attend les commandes, puis la page : une fiche ouverte
 * pendant un changement de page est refusée par iOS. `open` doit effacer la demande de l'URL,
 * sinon un remontage du panel rouvrirait la fiche.
 */
export function useFocusOrderFromNotification(
  orderId: string | undefined,
  lists: Record<Status, Commande[]>,
  open: (status: Status, order: Commande) => void,
) {
  const status = (Object.keys(lists) as Status[]).find((s) =>
    lists[s].some((o) => o.id === orderId),
  );
  const latest = useRef({ lists, open });
  useEffect(() => {
    latest.current = { lists, open };
  });
  useEffect(() => {
    if (!orderId || !status) return;
    const timer = setTimeout(() => {
      const order = latest.current.lists[status].find((o) => o.id === orderId);
      if (order) latest.current.open(status, order);
    }, SHEET_AFTER_PAGE_MS);
    return () => clearTimeout(timer);
  }, [orderId, status]);
}

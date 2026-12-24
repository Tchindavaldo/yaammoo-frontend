import { useEffect, useState } from "react";
import { openPage } from "@/src/services/openPage";
import { useKnownOrder } from "../hooks/useKnownOrder";
import { openCallPage } from "../services/callPage";
import { onOrderContact } from "../services/openOrderContact";
import { canWriteAbout } from "../utils/orderContact";

/** Commande pas encore chargee, ou statut pas a jour : attente avant d'ouvrir quand meme. */
const WAIT_MS = 5000;

/**
 * Ouvre la fiche demandee par `openOrderContact`, sans aucune requete : livreur → « Mes
 * livraisons », client → « Commandes ». Commande introuvable dans l'app : page d'appel, ou le
 * serveur dit si l'appel est permis. N'affiche rien.
 */
export function OrderContactLink() {
  // Nouvel objet a chaque demande : un second tap sur le meme lien rouvre la fiche.
  const [request, setRequest] = useState<{ orderId: string } | null>(null);
  const { order, asDriver } = useKnownOrder(request?.orderId ?? "");
  const known = !!order;
  const contactable = !!order && canWriteAbout(order);

  useEffect(() => onOrderContact((orderId) => setRequest({ orderId })), []);

  useEffect(() => {
    if (!request) return;
    const { orderId } = request;
    const open = () => {
      setRequest(null);
      if (!known) openCallPage(orderId);
      else if (asDriver) openPage({ pathname: "/account/driver-orders", params: { orderId } });
      else openPage({ pathname: "/(tabs)/orders", params: { orderId, tab: "contact" } });
    };
    const timer = setTimeout(open, contactable ? 0 : WAIT_MS);
    return () => clearTimeout(timer);
  }, [request, known, contactable, asDriver]);

  return null;
}

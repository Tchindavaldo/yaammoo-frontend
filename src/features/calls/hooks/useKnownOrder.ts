import { useDriverContext } from "@/src/features/driver/context/DriverContext";
import { useOrdersContext } from "@/src/features/orders/context/OrderContext";
import type { Commande } from "@/src/types";

/**
 * Commande deja chargee dans l'app : je la livre (`asDriver`) ou je l'ai passee.
 * Absente au tout debut, quand un lien ou une notification a ouvert l'app.
 */
export function useKnownOrder(orderId: string): { order?: Commande; asDriver: boolean } {
  const { orders } = useOrdersContext();
  const { orders: deliveries } = useDriverContext();
  const delivery = deliveries.find((o) => o.id === orderId);
  return { order: delivery ?? orders.find((o) => o.id === orderId), asDriver: !!delivery };
}

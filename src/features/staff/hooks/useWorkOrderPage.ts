import type { Href } from "expo-router";
import { useDriverContext } from "@/src/features/driver/context/DriverContext";
import { useMerchantMode } from "@/src/features/merchant/context/MerchantModeContext";
import { useMerchant } from "@/src/features/merchant/hooks/useMerchant";

const PENDING = "/(tabs)";
const PROGRESS = "/(tabs)/work-progress";
const DONE = "/(tabs)/work-done";

const driverTab = (status?: string) =>
  status === "delivering" ? PROGRESS : status === "delivered" ? DONE : PENDING;
const staffTab = (status?: string) =>
  !status || status === "pending" ? PENDING : status === "processing" ? PROGRESS : DONE;

/**
 * Page d'une commande a livrer ou a preparer, demandee par une notification ou un lien.
 * Mode travail : l'onglet de la navbar (Attente / En cours / Termine) ou elle se trouve
 * REELLEMENT. Sinon : « Mes livraisons », seule page des livraisons hors mode livreur.
 */
export function useWorkOrderPage() {
  const { isDriverMode, isStaffMode, driverShopId, driverShops, enterDriver } = useMerchantMode();
  const { orders: deliveries } = useDriverContext();
  const { orders: shopOrders } = useMerchant();

  const deliveryPage = (orderId?: string, tab?: "contact"): Href => {
    const params = { ...(orderId && { orderId }), ...(tab && { tab }) };
    if (!isDriverMode) return { pathname: "/account/driver-orders", params } as Href;
    const order = deliveries.find((o) => o.id === orderId);
    // Les onglets montrent UNE boutique : on passe sur celle de la commande.
    const shop = order?.fastFoodId;
    if (shop && shop !== driverShopId && driverShops.some((s) => s.fastFoodId === shop)) enterDriver(shop);
    return { pathname: driverTab(order?.status), params } as Href;
  };

  /** Route d'une notification, ramenee a l'onglet de travail quand il y en a un. */
  const workRoute = (route: string, orderId?: string): Href => {
    if (/^\/(account\/driver-orders|\(tabs\)\/driver)/.test(route)) return deliveryPage(orderId);
    if (isStaffMode && route.startsWith("/(tabs)/boutique")) {
      return staffTab(shopOrders.find((o) => o.id === orderId)?.status) as Href;
    }
    return route as Href;
  };

  return { deliveryPage, workRoute };
}

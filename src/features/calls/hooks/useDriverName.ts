import { useEffect, useState } from "react";
import { driverService, type DriverProfile } from "@/src/features/driver/services/driverService";
import { ratingStatsCache } from "@/src/features/orders/services/ratingStatsCache";
import type { Commande } from "@/src/types";

/**
 * Nom du livreur d'une commande, vu du client ; `""` tant qu'il est inconnu.
 * Meme cache que l'onglet « Livreur » : deja ouvert, le nom s'affiche sans attendre.
 */
export function useDriverName(order: Commande | undefined): string {
  const orderId = order?.id ?? "";
  const driverId = order?.driverId ?? "";
  const [driver, setDriver] = useState<DriverProfile | undefined>(() =>
    ratingStatsCache.get<DriverProfile>("driver", driverId, orderId),
  );

  useEffect(() => {
    setDriver(ratingStatsCache.get<DriverProfile>("driver", driverId, orderId));
    if (!driverId) return;
    let alive = true;
    driverService
      .getDriverInfo(driverId)
      .then((profile) => {
        ratingStatsCache.set("driver", driverId, orderId, profile);
        if (alive) setDriver(profile);
      })
      // Appel et message restent possibles sans le nom.
      .catch((e: any) => console.warn("[calls] livreur non charge", e?.message || e));
    return () => {
      alive = false;
    };
  }, [driverId, orderId]);

  return driver?.displayName || `${driver?.prenom || ""} ${driver?.nom || ""}`.trim();
}

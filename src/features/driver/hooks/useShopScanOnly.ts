import axios from "axios";
import { useEffect, useState } from "react";
import { Config } from "@/src/api/config";

/**
 * Boutique dont la livraison se valide SEULEMENT par le scan du QR du client :
 * boutique relais (`relayShop`, agent relais WhatsApp) ou boutique WhatsApp
 * (`whatsappOrders`). Le livreur y voit « Scanner » au lieu de « Terminer »
 * (décision du 22/12/2026) ; le serveur refuse de toute façon « livrée » sans QR.
 *
 * Lu sur `GET /fastFood/:id` (champs publics de la boutique), une fois par
 * boutique et par session. Inconnu ou en échec : `false` (bouton Terminer, le
 * serveur reste la vraie garde).
 */
const cache: Record<string, boolean> = {};
const inFlight: Record<string, Promise<boolean>> = {};

const fetchScanOnly = (id: string): Promise<boolean> => {
  if (!inFlight[id]) {
    inFlight[id] = axios
      .get(`${Config.apiUrl}/fastFood/${id}`)
      .then((res) => {
        const d = res.data?.data ?? {};
        cache[id] = d.relayShop === true || d.whatsappOrders === true;
        return cache[id];
      })
      .catch((e) => {
        console.warn("[driver] boutique indisponible pour le mode scan", id, e?.message);
        delete inFlight[id];
        return false;
      });
  }
  return inFlight[id];
};

export const useShopScanOnly = (fastFoodId?: string | null): boolean => {
  const id = fastFoodId ? String(fastFoodId) : "";
  const [scanOnly, setScanOnly] = useState<boolean>(() => (id ? cache[id] === true : false));

  useEffect(() => {
    if (!id) return;
    if (id in cache) {
      setScanOnly(cache[id]);
      return;
    }
    let alive = true;
    fetchScanOnly(id).then((v) => {
      if (alive) setScanOnly(v);
    });
    return () => {
      alive = false;
    };
  }, [id]);

  return scanOnly;
};

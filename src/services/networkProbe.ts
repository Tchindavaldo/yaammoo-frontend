import { Platform } from "react-native";

import { Config } from "@/src/api/config";

/**
 * Sonde « Internet repond-il ? » : UNE cible qui repond suffit.
 *
 * ⚠️ Cloudflare etait la seule cible. Un operateur qui la bloque ou la ralentit
 * suffisait a afficher « Pas de connexion Internet » et a rejeter TOUTES les
 * requetes, sans issue sur l'ecran de connexion (aucun socket pour prouver le
 * contraire). « Hors ligne » exige desormais l'echec de toutes les cibles.
 *
 * Cloudflare et Google : detection de portail captif, 204 exige (un forfait
 * epuise redirige vers le portail operateur, qui repond 200).
 */
export const PROBE_URL = "https://cp.cloudflare.com/generate_204";
const BACKUP_PROBE_URL = "https://www.gstatic.com/generate_204";

/**
 * ⚠️ WEB : sans en-tete CORS, le navigateur rejette la sonde alors que le reseau
 * marche. On y sonde en `no-cors` : reponse opaque (statut illisible), mais la
 * promesse n'est resolue QUE si le serveur a repondu.
 */
export const IS_WEB = Platform.OS === "web";

/** Avance laissee a Cloudflare : les secours ne partent que s'il tarde ou echoue. */
const BACKUP_DELAY_MS = 1000;

type Accept = (response: Response) => boolean;

const is204: Accept = (response) => response.status === 204;

/**
 * Notre serveur ne sert que de preuve POSITIVE : en HTTPS, toute reponse (404 et
 * 502 compris) prouve que le lien passe. Endormi ou en panne, il ne rend pas
 * l'app hors ligne, puisque les autres cibles repondent.
 */
const anyResponse: Accept = () => true;

/** `true` des qu'une cible repond, `false` si aucune ne repond avant `timeoutMs`. */
export function probeInternet(timeoutMs: number): Promise<boolean> {
  return new Promise((resolve) => {
    const controller = new AbortController();
    let finished = false;
    let backupsStarted = false;
    let pending = 0;

    const finish = (online: boolean) => {
      if (finished) return;
      finished = true;
      clearTimeout(killer);
      clearTimeout(backupTimer);
      controller.abort();
      resolve(online);
    };

    const tryTarget = (url: string, accept: Accept) => {
      pending += 1;
      const failed = () => {
        pending -= 1;
        startBackups();
        if (pending === 0) finish(false);
      };
      fetch(url, {
        method: "GET",
        signal: controller.signal,
        // Le cache masquerait une coupure en rejouant une reponse deja recue.
        cache: "no-store",
        ...(IS_WEB && { mode: "no-cors" as const }),
      }).then(
        (response) => (IS_WEB || accept(response) ? finish(true) : failed()),
        failed,
      );
    };

    const startBackups = () => {
      if (backupsStarted || finished) return;
      backupsStarted = true;
      tryTarget(BACKUP_PROBE_URL, is204);
      tryTarget(`${Config.apiUrl}/`, anyResponse);
    };

    const killer = setTimeout(() => finish(false), timeoutMs);
    const backupTimer = setTimeout(startBackups, BACKUP_DELAY_MS);
    tryTarget(PROBE_URL, is204);
  });
}

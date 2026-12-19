import AsyncStorage from "@react-native-async-storage/async-storage";
import { acceptLegal, LegalStatus } from "./legalService";

/**
 * Acceptation des conditions faite AVANT la connexion (onboarding) : personne
 * n'est encore connecte, `POST /legal/accept` est impossible. Le choix est
 * garde sur l'appareil puis envoye au backend par `LegalContext` des que le
 * premier compte se connecte, avant d'afficher l'ecran d'acceptation.
 */
const KEY = "legal_pending_acceptance";

/**
 * `version` null : acceptee alors que le texte n'avait pas pu etre charge
 * (hors connexion) ; elle vaut alors pour la version en vigueur a la connexion.
 */
type PendingAcceptance = { version: number | null; acceptedAt: string };

export const savePendingAcceptance = (version: number | null) =>
  AsyncStorage.setItem(
    KEY,
    JSON.stringify({ version, acceptedAt: new Date().toISOString() }),
  ).catch(() => {});

const readPending = async (): Promise<PendingAcceptance | null> => {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return typeof parsed?.version === "number" || parsed?.version === null
      ? parsed
      : null;
  } catch {
    return null;
  }
};

const clearPending = () => AsyncStorage.removeItem(KEY).catch(() => {});

/**
 * Applique l'acceptation en attente au statut du compte qui vient de se
 * connecter, et renvoie le statut a afficher.
 * - Meme version que celle en vigueur et pas encore acceptee : envoi au
 *   backend, l'ecran d'acceptation ne s'affiche pas.
 * - Deja acceptee par ce compte, ou version plus recente publiee depuis :
 *   rien n'est envoye (l'ecran d'acceptation prend le relais si besoin).
 * L'attente ne sert qu'au premier compte connecte : elle est effacee apres.
 * Echec reseau : gardee pour la prochaine connexion, statut inchange.
 */
export const applyPendingAcceptance = async (
  status: LegalStatus,
): Promise<LegalStatus> => {
  const pending = await readPending();
  if (!pending) return status;
  const version = pending.version ?? status.latestVersion;
  if (!status.mustAccept || version === null || version !== status.latestVersion) {
    await clearPending();
    return status;
  }
  try {
    const next = await acceptLegal(version);
    await clearPending();
    return next;
  } catch (error) {
    console.warn("Acceptation des conditions en attente non envoyee:", error);
    return status;
  }
};

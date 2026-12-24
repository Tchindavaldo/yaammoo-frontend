import { auth } from "./firebase";
import { socketService } from "./socket";

/**
 * Preuve du compte sur la connexion en direct (`prove_user`, backend
 * `architecture/socket-events.md`).
 *
 * `join_user` ne porte que l'identifiant du compte, que n'importe qui peut envoyer.
 * Le serveur n'envoie donc le chat et les appels qu'a une connexion qui a presente un
 * jeton Firebase valide. La preuve vaut pour UNE connexion : elle repart a chaque
 * reconnexion, en arriere-plan, sans rien afficher.
 */

const ANSWER_TIMEOUT_MS = 10_000;
/** Jeton indisponible, refus ou silence : essais espaces, tant que cette connexion tient. */
const RETRY_DELAYS_MS = [5_000, 20_000, 60_000];

type Answer = "proven" | "refused" | "none";

/** Connexions (`socket.id`) : celle que le serveur a acceptee, celle en cours de preuve. */
let provenOn: string | null = null;
let provingOn: string | null = null;
const listeners = new Set<() => void>();

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Toujours la meme connexion et le meme compte ? */
const isCurrent = (socketId: string, userId: string) =>
  socketService.getSocket().id === socketId && auth.currentUser?.uid === userId;

async function sendProof(socketId: string, userId: string, renew: boolean): Promise<Answer> {
  try {
    const token = await auth.currentUser?.getIdToken(renew);
    if (!token || !isCurrent(socketId, userId)) return "none";
    const answer = await socketService
      .getSocket()
      .timeout(ANSWER_TIMEOUT_MS)
      .emitWithAck("prove_user", { token });
    return answer?.success === true ? "proven" : "refused";
  } catch {
    return "none";
  }
}

/** Prouve le compte sur la connexion en cours. Sans effet si c'est deja fait, ou en route. */
export async function proveAccount(userId: string): Promise<void> {
  const socketId = socketService.getSocket().id;
  if (!socketId || provenOn === socketId || provingOn === socketId) return;
  provingOn = socketId;
  let renew = false;
  for (const delay of [0, ...RETRY_DELAYS_MS]) {
    if (delay) await wait(delay);
    // Reconnexion : la nouvelle connexion a deja lance sa propre preuve.
    if (!isCurrent(socketId, userId)) break;
    const answer = await sendProof(socketId, userId, renew);
    if (answer === "proven") {
      provenOn = socketId;
      listeners.forEach((listener) => listener());
      break;
    }
    renew = answer === "refused";
  }
  if (provingOn === socketId) provingOn = null;
}

/**
 * Previent que le chat et les appels arrivent de nouveau en direct : ce qui est tombe
 * pendant la coupure n'est pas rejoue, l'ecran concerne le relit a ce moment.
 */
export function onSocketProven(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

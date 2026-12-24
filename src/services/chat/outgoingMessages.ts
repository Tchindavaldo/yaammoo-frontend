/**
 * Envoi INSTANTANE dans un chat : la bulle apparait au tap, avant la reponse du
 * serveur, puis devient sur place le message enregistre.
 *
 * Fonctions pures partagees par tous les chats de l'app (support client,
 * messages boutique, chat livreur <-> client). Aucun rendu ici : chaque chat
 * garde ses propres composants (CLAUDE.md R16).
 * Doc : architecture/chat-envoi-instantane.md
 */

/** Absent = message enregistre par le serveur. */
export type OutgoingStatus = "sending" | "failed";

export interface ChatItem {
  id: string;
  text: string;
  /** ISO 8601. */
  createdAt: string;
  /**
   * Donne par le telephone qui ecrit : la bulle garde la meme cle du tap a
   * l'enregistrement. Un serveur qui le renvoie rend l'echo d'un envoi certain.
   */
  localId?: string;
  status?: OutgoingStatus;
}

let sequence = 0;

/** Identifiant provisoire, unique sur ce telephone. */
export const newLocalId = (): string =>
  `local-${Date.now().toString(36)}-${(++sequence).toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

/** Cle React stable : la bulle n'est pas recreee quand le serveur repond. */
export const messageKey = (message: ChatItem): string => message.localId ?? message.id;

const saved = <T extends ChatItem>(message: T, localId: string): T => ({
  ...message,
  localId,
  status: undefined,
});

/**
 * Ajoute un message arrive par le socket. L'echo de son propre envoi peut
 * arriver AVANT la reponse HTTP : il remplace alors la bulle provisoire.
 */
export function receiveMessage<T extends ChatItem>(list: T[], incoming: T, mine: boolean): T[] {
  if (list.some((m) => m.id === incoming.id)) return list;
  if (mine) {
    const index = list.findIndex((m) =>
      incoming.localId
        ? m.localId === incoming.localId
        : m.status === "sending" && m.text === incoming.text,
    );
    if (index >= 0) {
      const next = [...list];
      next[index] = saved(incoming, list[index].localId ?? incoming.id);
      return next;
    }
  }
  return [...list, incoming];
}

/** Reponse du serveur a l'envoi `localId`. */
export function confirmMessage<T extends ChatItem>(list: T[], localId: string, message: T): T[] {
  const others = list.filter((m) => m.id !== message.id || m.localId === localId);
  const index = others.findIndex((m) => m.localId === localId);
  if (index < 0) return others.some((m) => m.id === message.id) ? others : [...others, message];
  others[index] = saved(message, localId);
  return others;
}

/** Dates ISO 8601 du serveur, toutes au meme format : l'ordre du texte est celui du temps. */
const byDate = (a: ChatItem, b: ChatItem): number =>
  a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0;

/**
 * Fusionne des messages relus sur le serveur (page plus ancienne, rattrapage
 * apres une coupure). Le serveur fait foi, dans l'ordre des dates ; ce qui n'est
 * pas encore enregistre reste en dernier.
 */
export function mergeMessages<T extends ChatItem>(list: T[], fresh: T[]): T[] {
  const isFresh = (m: T) =>
    fresh.some((f) => f.id === m.id || (!!m.localId && f.localId === m.localId));
  const kept = list.filter((m) => !isFresh(m));
  return [
    ...[...kept.filter((m) => !m.status), ...fresh].sort(byDate),
    ...kept.filter((m) => !!m.status),
  ];
}

/** L'envoi a echoue : la bulle reste, avec la possibilite de reessayer. */
export function failMessage<T extends ChatItem>(list: T[], localId: string): T[] {
  return list.map((m) =>
    m.localId === localId && m.status === "sending" ? { ...m, status: "failed" as const } : m,
  );
}

/** Nouvel essai : le message repart, donc il passe en dernier. */
export function resendMessage<T extends ChatItem>(list: T[], localId: string): T[] {
  const message = list.find((m) => m.localId === localId && m.status === "failed");
  if (!message) return list;
  return [
    ...list.filter((m) => m !== message),
    { ...message, status: "sending" as const, createdAt: new Date().toISOString() },
  ];
}

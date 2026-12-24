import { dateLocale, t } from "@/src/i18n";

/** 65 000 ms -> « 1:05 ». */
export const formatDuration = (ms: number): string => {
  const seconds = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
};

export const formatTime = (iso: string): string =>
  new Date(iso).toLocaleTimeString(dateLocale(), { hour: "2-digit", minute: "2-digit" });

export const dayOf = (iso: string): string => new Date(iso).toDateString();

export const formatDay = (iso: string): string => {
  const date = new Date(iso);
  const today = new Date();
  if (date.toDateString() === today.toDateString()) return t("Aujourd'hui");
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) return t("Hier");
  return date.toLocaleDateString(dateLocale(), {
    day: "numeric",
    month: "long",
    ...(date.getFullYear() === today.getFullYear() ? {} : { year: "numeric" }),
  });
};

const BARS = 27;

/**
 * Hauteurs (0 a 1) des barres d'une note vocale. Decoratives : tirees de la cle
 * du message, donc toujours les memes pour une note, sans analyser le fichier.
 */
export const waveform = (key: string): number[] => {
  let seed = 7;
  for (let i = 0; i < key.length; i++) seed = (Math.imul(seed, 31) + key.charCodeAt(i)) >>> 0;
  return Array.from({ length: BARS }, (_, i) => {
    seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
    // Debut et fin plus calmes, comme une phrase.
    const envelope = 0.55 + 0.45 * Math.sin((Math.PI * (i + 1)) / (BARS + 1));
    return 0.25 + 0.75 * envelope * ((seed >>> 16) / 65535);
  });
};

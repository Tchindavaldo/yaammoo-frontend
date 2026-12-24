import { processColor } from "react-native";
import { t } from "@/src/i18n";
import { DS } from "@/src/theme/ds";

/**
 * Textes de l'ecran d'appel natif et de ses notifications, traduits ici puis
 * gardes sur le telephone : il sonne aussi quand l'app est fermee.
 * Cles = `CallLabel` (CallLabel.kt et CallLabel.swift), meme liste des trois cotes.
 */
export const callLabels = (): Record<string, string> => ({
  driver: t("Votre livreur"),
  client: t("Votre client"),
  incoming: t("Appel entrant"),
  calling: t("Appel en cours…"),
  ringing: t("Ça sonne…"),
  connecting: t("Connexion…"),
  online: t("En ligne"),
  weak: t("Connexion faible"),
  reconnecting: t("Reconnexion…"),
  driverUnreachable: t("Livreur injoignable par internet"),
  clientUnreachable: t("Client injoignable par internet"),
  stillTrying: t("Nous essayons encore de le joindre."),
  callByPhone: t("Appeler par téléphone"),
  phoneCost: t("Appel normal, au tarif de votre opérateur."),
  answer: t("Répondre"),
  decline: t("Refuser"),
  hangUp: t("Raccrocher"),
  close: t("Fermer"),
  minimize: t("Réduire"),
  microphone: t("Micro"),
  microphoneOff: t("Micro coupé"),
  speaker: t("Haut-parleur"),
  earpiece: t("Téléphone"),
  headset: t("Écouteurs"),
  bluetooth: t("Bluetooth"),
  ongoing: t("Appel en cours"),
  ended: t("Appel terminé"),
  declined: t("Appel refusé"),
  busy: t("Déjà en appel"),
  noAnswer: t("Pas de réponse"),
  lost: t("Connexion perdue"),
  failed: t("L’appel n’a pas abouti"),
  maxDuration: t("Durée maximum atteinte"),
  elsewhere: t("Répondu sur un autre téléphone"),
  microphoneNeeded: t("Autorisez le micro pour parler"),
  channelIncoming: t("Appels entrants"),
  channelOngoing: t("Appel en cours"),
});

/** Couleurs de l'ecran d'appel natif : celles du theme, jamais recopiees en natif. */
export const callTheme = (): Record<string, number> => {
  const colors: Record<string, string> = {
    background: DS.ink,
    text: DS.onInk,
    muted: DS.onInkMuted,
    fill: DS.onInkFill,
    accent: DS.accent,
    online: DS.successOnDark,
    warning: DS.warning,
    answer: DS.successStrong,
    danger: DS.danger,
  };
  return Object.fromEntries(
    Object.entries(colors).map(([name, color]) => [name, processColor(color) as number]),
  );
};

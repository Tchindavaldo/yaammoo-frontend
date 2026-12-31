// ============================================================================
// Dérivation TEXTUELLE de la ligne de réclamation (icône, titre, description) —
// extraite de `ClaimRowSlide` pour respecter le plafond de 500 lignes (R4).
// Fonctions pures : aucun state, aucun hook, juste la logique d'état → texte.
// ============================================================================
import type { Ionicons } from "@expo/vector-icons";
import type { BonusProgress } from "../types/bonus.types";
import type { CampaignInfo } from "../hooks/useCampaignPhase";
import { t } from "@/src/i18n";

const fmt = (n: number) => n.toLocaleString("fr-FR");

export interface ClaimRowStateFlags {
  upload?: { phase: "compressing" | "uploading"; progress: number };
  inactiveWithReward: boolean;
  isInactive: boolean;
  isRedeemed: boolean;
  isApproved: boolean;
  isPending: boolean;
  isFlyerStep: boolean;
  isEligible: boolean;
  campaign: CampaignInfo;
  fieldsCount: number;
  hasFastFoodId: boolean;
  progress: BonusProgress;
  description?: string;
  /** Fin des accès livrés (compte Netflix…), pour dire combien de jours il reste. */
  accessEndsAt?: string | null;
}

/** Jours restants au calendrier : 0 = dernier jour. */
const daysLeft = (iso: string) => {
  const end = new Date(iso).setHours(0, 0, 0, 0);
  return Math.max(0, Math.round((end - new Date().setHours(0, 0, 0, 0)) / 86400000));
};

/** Accès livrés : « prête », puis les jours restants s'ils sont connus. */
const readyDesc = (accessEndsAt?: string | null): string => {
  if (!accessEndsAt || isNaN(Date.parse(accessEndsAt))) return t("Ta récompense est prête !");
  const n = daysLeft(accessEndsAt);
  if (n === 0) return t("Ta récompense se termine aujourd'hui.");
  if (n === 1) return t("Ta récompense est prête ! Encore 1 jour.");
  return t("Ta récompense est prête ! Encore {{a}} jours.", { a: n });
};

export const claimIconOf = (
  f: ClaimRowStateFlags,
  cred: boolean,
): keyof typeof Ionicons.glyphMap => {
  if (f.upload)
    return f.upload.phase === "compressing"
      ? "cog-outline"
      : "cloud-upload-outline";
  if (f.inactiveWithReward) return cred ? "key-outline" : "checkmark-circle";
  if (f.isInactive) return "eye-off-outline";
  if (f.isRedeemed) return "checkmark-done-outline";
  if (f.isApproved) return "checkmark-circle";
  if (f.isPending) return "hourglass-outline";
  if (f.isFlyerStep)
    return f.campaign.action === "upload"
      ? "videocam-outline"
      : f.campaign.phase === "before_download"
        ? "time-outline"
        : "download-outline";
  if (f.isEligible) return "gift";
  return "lock-closed-outline";
};

export const claimTitleOf = (f: ClaimRowStateFlags): string => {
  if (f.upload)
    return f.upload.phase === "compressing"
      ? t("Compression en cours")
      : t("Envoi en cours");
  if (f.inactiveWithReward) return t("Ta récompense reste disponible");
  if (f.isInactive) return t("Offre non activée");
  if (f.isRedeemed) return t("Bonus déjà utilisé");
  if (f.isApproved) return t("Bonus validé");
  if (f.isPending) return t("Demande en cours");
  if (f.isFlyerStep) return f.campaign.title || t("Télécharger le flyer");
  if (f.isEligible) return t("Réclamer ce bonus");
  return t("Pas encore disponible");
};

export const claimDescOf = (f: ClaimRowStateFlags): string => {
  // Envoi en cours : la phase prime sur le message de campagne — le user doit
  // comprendre pourquoi ça dure (une compression peut prendre une minute).
  if (f.upload)
    return f.upload.phase === "compressing"
      ? t("Compression de ta vidéo en cours… Garde l'application ouverte.")
      : t("Envoi de ta vidéo en cours… Garde l'application ouverte.");
  if (f.inactiveWithReward)
    return t("Le fastfood a retiré cette offre, mais ta récompense reste valable — tu peux toujours y accéder.");
  if (f.isInactive)
    return t("Cette offre n'est pas encore activée. reviens bientôt pour en profiter.");
  if (f.isRedeemed)
    return t("Tu as déjà utilisé ce code. Les compteurs repartent à zéro, tu peux re-devenir éligible.");
  // Approuvé mais rien à délivrer encore : la récompense est provisionnée
  // manuellement (Netflix…), elle arrivera par socket `bonus.reward_credentials`.
  if (f.isApproved)
    return f.fieldsCount > 0
      ? readyDesc(f.accessEndsAt)
      : t("Récompense en cours de préparation. Tu seras notifié dès qu'elle est prête.");
  if (f.isPending)
    return f.hasFastFoodId
      ? t("Ta demande a bien été envoyée et attend la validation du fastfood. Tu recevras une notification dès qu'elle est acceptée.")
      : t("Ta demande est en cours de traitement. Tu seras notifié dès qu'elle est validée et que ton bonus est disponible.");
  // Campagne datée : le message suit la phase (avant téléchargement, jour J,
  // publication, envoi de la preuve). À défaut de calendrier, la consigne du
  // bonus fait foi — plus précise que n'importe quel texte générique.
  if (f.isFlyerStep)
    return (
      f.campaign.desc ||
      f.description ||
      t("Télécharge le flyer et publie-le en statut pour obtenir ce bonus.")
    );
  if (f.isEligible)
    return t("Tu remplis les conditions. Appuie sur Réclamer pour obtenir ton bonus.");
  if (f.progress.measurable && f.progress.target > 0) {
    return f.progress.unit === "FCFA"
      ? t("Tu y es presque ! Encore {{a}} FCFA à dépenser pour remplir les conditions et débloquer ce bonus.", { a: fmt(f.progress.remaining) })
      : t("Tu y es presque ! Encore {{a}} commande{{b}} à passer pour remplir les conditions et débloquer ce bonus.", { a: f.progress.remaining, b: f.progress.remaining > 1 ? "s" : "" });
  }
  return t("Continue de commander pour remplir les conditions de ce bonus. Il se débloquera automatiquement dès que tu y seras.");
};

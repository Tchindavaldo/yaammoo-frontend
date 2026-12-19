import { OnboardingStepMode } from "../../services/onboardingSteps";

/** Props communes des etapes d'onboarding (`OnboardingFlow`). */
export type StepProps = {
  /** Hauteur de l'illustration, calculee une fois pour l'ecran. */
  heroHeight: number;
  /** Etape suivante (ou fin du parcours apres la derniere). */
  onNext: () => void;
  /**
   * `ask` : le bouton ouvre la popup systeme. `settings` : refusee
   * definitivement, le bouton ouvre les reglages du telephone.
   */
  mode: OnboardingStepMode;
  /**
   * « Plus tard » sous une popup : Android seulement. iOS (App Review
   * 5.1.1(iv)) : apres le message, l'utilisateur doit toujours arriver a la
   * popup systeme, qui porte elle-meme le refus. En mode `settings` (aucune
   * popup ne suit), « Plus tard » est propose partout.
   */
  canSkip: boolean;
};

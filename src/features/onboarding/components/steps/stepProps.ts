/** Props communes des etapes d'onboarding (`OnboardingFlow`). */
export type StepProps = {
  /** Hauteur de l'illustration, calculee une fois pour l'ecran. */
  heroHeight: number;
  /** Etape suivante (ou fin du parcours apres la derniere). */
  onNext: () => void;
  /**
   * « Plus tard » autorise : Android seulement. iOS (App Review 5.1.1(iv)) :
   * apres le message, l'utilisateur doit toujours arriver a la popup systeme,
   * qui porte elle-meme le refus.
   */
  canSkip: boolean;
};

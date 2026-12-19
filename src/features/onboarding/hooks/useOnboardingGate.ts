import { useAuth } from "@/src/features/auth/context/AuthContext";
import { useCallback, useEffect, useState } from "react";
import {
  getOnboardingState,
  OnboardingState,
  peekOnboardingState,
  setOnboardingState,
} from "../services/onboardingStorage";
import {
  OnboardingStepId,
  resolveOnboardingSteps,
} from "../services/onboardingSteps";

/**
 * - `loading` : etat de l'appareil ou session pas encore connus (sous le
 *               splash) : la porte couvre l'accueil, rien ne doit clignoter ;
 * - `active`  : premier lancement, etapes a parcourir ;
 * - `done`    : deja fait (ou compte deja connecte) : l'accueil s'affiche.
 */
export type OnboardingGateStatus = "loading" | "active" | "done";

/**
 * Decide si l'onboarding s'affiche avant l'accueil, une seule fois par
 * installation. Un compte deja connecte au moment de la mise a jour n'y passe
 * jamais (`legacy`) : il a deja vu ces demandes a sa premiere connexion.
 */
export function useOnboardingGate() {
  const { loading, isSignedIn } = useAuth();
  // undefined = lecture en cours ; null = jamais fait.
  const [stored, setStored] = useState<OnboardingState | null | undefined>(
    peekOnboardingState,
  );
  const [steps, setSteps] = useState<OnboardingStepId[] | null>(null);

  useEffect(() => {
    if (stored !== undefined) return;
    let cancelled = false;
    getOnboardingState().then((value) => {
      if (!cancelled) setStored(value);
    });
    return () => {
      cancelled = true;
    };
  }, [stored]);

  useEffect(() => {
    if (stored !== null || loading || steps) return;
    if (isSignedIn) {
      setOnboardingState("legacy");
      setStored("legacy");
      return;
    }
    let cancelled = false;
    resolveOnboardingSteps()
      .catch((): OnboardingStepId[] => ["legal"])
      .then((next) => {
        if (!cancelled) setSteps(next);
      });
    return () => {
      cancelled = true;
    };
  }, [stored, loading, isSignedIn, steps]);

  /** Fin du parcours : plus jamais affiche sur cet appareil. */
  const finish = useCallback(() => {
    setOnboardingState("flow");
    setStored("flow");
  }, []);

  const status: OnboardingGateStatus = stored
    ? "done"
    : steps
      ? "active"
      : "loading";

  return { status, steps: steps ?? [], finish };
}

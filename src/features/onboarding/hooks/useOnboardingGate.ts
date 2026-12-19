import { useAuth } from "@/src/features/auth/context/AuthContext";
import { useCallback, useEffect, useState } from "react";
import {
  markOnboardingHandled,
  onboardingHandledThisLaunch,
} from "../services/onboardingStorage";
import {
  buildOnboardingSteps,
  DeviceOnboardingState,
  OnboardingStep,
  readDeviceOnboardingState,
} from "../services/onboardingSteps";

/**
 * - `loading` : session ou etat de l'appareil pas encore connus (sous le
 *               splash) : la porte couvre l'ecran, rien ne doit clignoter ;
 * - `active`  : au moins une etape a parcourir ;
 * - `done`    : rien a demander (ou parcours fini) : l'app s'affiche.
 */
export type OnboardingGateStatus = "loading" | "active" | "done";

/**
 * Decide, UNE fois par ouverture de l'app, s'il faut passer par l'onboarding :
 * chaque autorisation non accordee revient (conditions, notifications,
 * localisation), connecte ou non. L'etat de l'appareil est lu des le montage,
 * en parallele du chargement de la session : la decision tombe en meme temps
 * que la session, sans attente visible.
 */
export function useOnboardingGate() {
  const { loading, isSignedIn } = useAuth();
  const [handled, setHandled] = useState(onboardingHandledThisLaunch);
  const [device, setDevice] = useState<DeviceOnboardingState | null>(null);
  // Figees a la decision : une connexion pendant le parcours ne les change pas.
  const [steps, setSteps] = useState<OnboardingStep[] | null>(null);

  useEffect(() => {
    if (handled) return;
    let cancelled = false;
    readDeviceOnboardingState()
      .catch(
        (): DeviceOnboardingState => ({
          legalAccepted: true,
          notifications: null,
          location: null,
        }),
      )
      .then((next) => {
        if (!cancelled) setDevice(next);
      });
    return () => {
      cancelled = true;
    };
  }, [handled]);

  useEffect(() => {
    if (handled || steps || loading || !device) return;
    const next = buildOnboardingSteps(device, isSignedIn);
    if (next.length === 0) {
      markOnboardingHandled();
      setHandled(true);
      return;
    }
    setSteps(next);
  }, [handled, steps, loading, device, isSignedIn]);

  /** Fin du parcours : plus rien jusqu'a la prochaine ouverture de l'app. */
  const finish = useCallback(() => {
    markOnboardingHandled();
    setHandled(true);
  }, []);

  const status: OnboardingGateStatus = handled
    ? "done"
    : steps
      ? "active"
      : "loading";

  return { status, steps: steps ?? [], finish };
}

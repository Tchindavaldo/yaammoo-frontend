import { useEffect } from "react";
import { isCallActive } from "@/modules/voice-call";
import { useCalls } from "../context/CallContext";

/**
 * Previent qu'un appel prend le telephone (il sonne, ou l'utilisateur appelle) :
 * l'ecran courant coupe alors son micro et sa lecture. `onStart` doit etre stable.
 */
export function useOnCallStart(onStart: () => void): void {
  const active = isCallActive(useCalls().snapshot);
  useEffect(() => {
    if (active) onStart();
  }, [active, onStart]);
}

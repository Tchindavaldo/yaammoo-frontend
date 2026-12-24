import { useEffect } from "react";
import { isCallActive } from "@/modules/voice-call";
import { onReleaseSound } from "@/src/services/audio/callAudio";
import { useCalls } from "../context/CallContext";

/**
 * Previent qu'un appel prend le telephone (il sonne, ou l'utilisateur appelle) :
 * l'ecran courant coupe alors son micro et sa lecture. `onStart` doit etre stable,
 * et sans effet quand il n'y a rien a couper : un meme appel previent deux fois.
 */
export function useOnCallStart(onStart: () => void): void {
  const active = isCallActive(useCalls().snapshot);
  useEffect(() => {
    if (active) onStart();
  }, [active, onStart]);
  // Appel lance d'ici : des le tap, avant que le systeme ne l'ouvre.
  useEffect(() => onReleaseSound(onStart), [onStart]);
}

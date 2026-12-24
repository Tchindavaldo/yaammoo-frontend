"use no memo"; // langue a chaud : le React Compiler figerait les textes t() (cf. architecture/i18n.md)
import type { SharedObject } from "expo";
import { createAudioPlayer, type AudioEvents, type AudioPlayer, type AudioStatus } from "expo-audio";
import { useCallback, useEffect, useRef, useState } from "react";
import { useOnCallStart } from "@/src/features/calls/hooks/useOnCallStart";
import { t, useLanguage } from "@/src/i18n";
import { blockedByCall, setVoiceNoteMode } from "@/src/services/audio/callAudio";
import { showToast } from "@/src/services/globalToast";

/** Note vocale en cours d'ecoute (une seule a la fois dans la conversation). */
export interface ChatTrack {
  /** Cle de la bulle. */
  key: string;
  /** `loading` : on a demande la lecture, le son arrive ; `playing` : on l'entend. */
  phase: "loading" | "playing" | "paused";
  /** 0 a 1. */
  progress: number;
}

/** Fichier jamais arrive (reseau coupe) : on rend la main au lieu de tourner sans fin. */
const LOAD_TIMEOUT_MS = 20_000;

const nextPhase = (current: ChatTrack["phase"], status: AudioStatus): ChatTrack["phase"] => {
  if (status.playing) return "playing";
  // Pause demandee : un fichier qui finit de se charger ne relance rien.
  if (current === "paused") return "paused";
  // Rechargement en cours de lecture : elle reprend toute seule.
  return current === "loading" || status.isBuffering ? "loading" : "paused";
};

/**
 * Evenements du lecteur. Un `AudioPlayer` EST un `SharedObject`, mais expo-audio
 * prend ce type dans `expo-modules-core`, que TypeScript ne trouve pas (range
 * dans `expo`) : on le reprend ici depuis `expo`. Aucun effet a l'execution.
 */
type PlayerEvents = InstanceType<SharedObject<AudioEvents>>;
const eventsOf = (player: AudioPlayer) => player as unknown as PlayerEvents;

/**
 * Lecteur UNIQUE d'une conversation : toucher une autre note arrete la
 * precedente. Un lecteur neuf par note : ses evenements ne peuvent pas etre
 * attribues a la bulle suivante. Libere a la fin de la note et au demontage.
 */
export function useChatPlayer() {
  useLanguage();
  const [track, setTrack] = useState<ChatTrack | null>(null);
  const trackRef = useRef<ChatTrack | null>(null);
  const playerRef = useRef<AudioPlayer | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  /** `trackRef` garde `toggle` stable : seule la bulle ecoutee se redessine. */
  const show = useCallback((next: ChatTrack | null) => {
    trackRef.current = next;
    setTrack(next);
  }, []);

  const stop = useCallback(() => {
    clearTimeout(timerRef.current);
    const player = playerRef.current;
    playerRef.current = null;
    show(null);
    if (!player) return;
    try {
      player.pause();
      player.remove();
    } catch {
      // Deja libere par le systeme.
    }
  }, [show]);

  useEffect(() => stop, [stop]);
  useOnCallStart(stop);

  const start = useCallback(
    (key: string, uri: string) => {
      if (blockedByCall()) return;
      stop();
      const player = createAudioPlayer({ uri }, { updateInterval: 100 });
      playerRef.current = player;
      show({ key, phase: "loading", progress: 0 });

      const fail = () => {
        if (playerRef.current !== player) return;
        stop();
        showToast(t("Impossible de lire cette note vocale"), "error");
      };
      timerRef.current = setTimeout(fail, LOAD_TIMEOUT_MS);

      eventsOf(player).addListener("playbackStatusUpdate", (status) => {
        const current = trackRef.current;
        if (playerRef.current !== player || !current) return;
        if (status.error) return fail();
        if (status.didJustFinish) return stop();
        if (status.playing) clearTimeout(timerRef.current);
        const phase = nextPhase(current.phase, status);
        const progress =
          status.duration > 0
            ? Math.min(1, status.currentTime / status.duration)
            : current.progress;
        if (phase !== current.phase || progress !== current.progress) {
          show({ key, phase, progress });
        }
      });

      setVoiceNoteMode("listen")
        .catch(() => {})
        .then(() => {
          if (playerRef.current === player && trackRef.current?.phase !== "paused") player.play();
        });
    },
    [show, stop],
  );

  /** Tap sur le bouton d'une note : lecture, pause ou reprise. */
  const toggle = useCallback(
    (key: string, uri: string | null) => {
      const current = trackRef.current;
      const player = playerRef.current;
      if (!player || current?.key !== key) {
        if (uri) start(key, uri);
      } else if (current.phase === "paused") {
        if (blockedByCall()) return;
        player.play();
        show({ ...current, phase: "loading" });
      } else {
        clearTimeout(timerRef.current);
        player.pause();
        show({ ...current, phase: "paused" });
      }
    },
    [show, start],
  );

  return { track, toggle, stop };
}

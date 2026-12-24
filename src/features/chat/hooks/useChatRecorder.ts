"use no memo"; // langue a chaud : le React Compiler figerait les textes t() (cf. architecture/i18n.md)
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  type RecordingOptions,
} from "expo-audio";
import { useCallback, useEffect, useRef, useState } from "react";
import { t, useLanguage } from "@/src/i18n";
import { showToast } from "@/src/services/globalToast";

export interface VoiceNote {
  uri: string;
  durationMs: number;
}

/** `full` : cinq minutes atteintes, le micro est coupe, il reste a envoyer ou supprimer. */
export type RecorderPhase = "idle" | "starting" | "recording" | "full";

/** Limite du serveur : 5 minutes. */
const MAX_MS = 5 * 60_000;
const MIN_MS = 1_000;

/** Voix : mono et 64 kbit/s, quatre fois moins a envoyer sur un reseau lent. */
const OPTIONS: RecordingOptions = {
  ...RecordingPresets.HIGH_QUALITY,
  numberOfChannels: 1,
  bitRate: 64_000,
};

const listenOnly = () =>
  setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {});

/**
 * Enregistrement d'une note vocale du chat. La barre d'enregistrement s'affiche
 * des le tap sur le micro (`starting`), sans attendre le systeme.
 */
export function useChatRecorder() {
  useLanguage();
  const recorder = useAudioRecorder(OPTIONS);
  const [phase, setPhase] = useState<RecorderPhase>("idle");
  const [elapsedMs, setElapsedMs] = useState(0);
  const phaseRef = useRef<RecorderPhase>("idle");
  const startedAt = useRef(0);
  const ticker = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  /** Change a chaque enregistrement : un demarrage annule entre-temps s'arrete de lui-meme. */
  const attempt = useRef(0);

  const move = useCallback((next: RecorderPhase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  /** Rend le micro. Le fichier est complet au retour, dans `recorder.uri`. */
  const halt = useCallback(async () => {
    clearInterval(ticker.current);
    try {
      await recorder.stop();
    } catch (e: any) {
      console.warn("[chat] arret du micro", e?.message || e);
    }
    // iOS : en mode enregistrement, la lecture sort par l'ecouteur. Sans attendre :
    // la note est prete, elle doit partir tout de suite.
    listenOnly();
  }, [recorder]);

  // Ecran quitte en plein enregistrement : expo-audio rend le micro, il reste a
  // remettre le son en mode ecoute.
  useEffect(
    () => () => {
      attempt.current += 1;
      clearInterval(ticker.current);
      if (phaseRef.current !== "idle") listenOnly();
    },
    [],
  );

  const start = useCallback(async () => {
    if (phaseRef.current !== "idle") return;
    const mine = ++attempt.current;
    setElapsedMs(0);
    move("starting");
    try {
      const { granted } = await requestRecordingPermissionsAsync();
      if (mine !== attempt.current) return;
      if (!granted) {
        move("idle");
        showToast(t("Autorisez le micro dans les réglages du téléphone pour enregistrer."), "error");
        return;
      }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      // Les options creent un fichier NEUF : la note precedente part peut-etre encore.
      await recorder.prepareToRecordAsync(OPTIONS);
      if (mine !== attempt.current) {
        await listenOnly();
        return;
      }
      recorder.record();
      startedAt.current = Date.now();
      move("recording");
      ticker.current = setInterval(() => {
        const elapsed = Date.now() - startedAt.current;
        setElapsedMs(Math.min(elapsed, MAX_MS));
        if (elapsed < MAX_MS) return;
        move("full");
        halt();
      }, 200);
    } catch (e: any) {
      console.error("chat micro:", e?.message || e);
      if (mine !== attempt.current) return;
      move("idle");
      await listenOnly();
      showToast(t("Impossible d'utiliser le micro"), "error");
    }
  }, [recorder, move, halt]);

  /** Corbeille : rien n'est garde. */
  const cancel = useCallback(async () => {
    const was = phaseRef.current;
    if (was === "idle") return;
    attempt.current += 1;
    move("idle");
    if (was === "recording") await halt();
  }, [move, halt]);

  /** Bouton d'envoi : la note, ou `null` si elle est trop courte. */
  const finish = useCallback(async (): Promise<VoiceNote | null> => {
    const was = phaseRef.current;
    if (was !== "recording" && was !== "full") return null;
    const durationMs = was === "full" ? MAX_MS : Date.now() - startedAt.current;
    attempt.current += 1;
    move("idle");
    if (was === "recording") await halt();
    if (durationMs < MIN_MS) {
      showToast(t("Note vocale trop courte"), "info");
      return null;
    }
    const uri = recorder.uri;
    if (!uri) {
      showToast(t("Impossible d'utiliser le micro"), "error");
      return null;
    }
    return { uri, durationMs: Math.min(durationMs, MAX_MS) };
  }, [recorder, move, halt]);

  return { phase, elapsedMs, start, cancel, finish };
}

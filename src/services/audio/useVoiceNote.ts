import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  useAudioRecorder,
  useAudioRecorderState,
} from "expo-audio";
import { useCallback, useRef } from "react";
import { useOnCallStart } from "@/src/features/calls/hooks/useOnCallStart";
import { blockedByCall, setVoiceNoteMode } from "./callAudio";

/**
 * Notes vocales (livraison) sur `expo-audio`, qui remplace `expo-av` retire du
 * SDK 57.
 *
 * Deux hooks sans rendu, partages par les ecrans d'enregistrement et de
 * lecture. Les objets natifs (recorder, player) sont crees ET liberes par les
 * hooks d'`expo-audio` au demontage : les ecrans n'ont plus de nettoyage a
 * faire (plus de `unloadAsync` / `stopAndUnloadAsync`).
 *
 * Pendant un appel, ni enregistrement ni lecture (voir `callAudio.ts`) : celui en
 * cours s'arrete quand l'appel sonne ou part, et ce qui est deja dit est garde.
 */

/** Enregistrement d'une note vocale (qualite haute, m4a). */
export function useVoiceNoteRecorder() {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const state = useAudioRecorderState(recorder, 500);
  /** Note arretee par un appel, rendue au bouton d'arret. */
  const kept = useRef<Promise<string | null> | null>(null);

  /**
   * Demande le micro puis demarre. `false` = permission refusee. Echoue pendant un
   * appel, l'utilisateur deja prevenu : `false` afficherait en plus « micro refuse ».
   */
  const start = useCallback(async (): Promise<boolean> => {
    if (blockedByCall()) throw new Error("micro pris par un appel");
    const { granted } = await requestRecordingPermissionsAsync();
    if (!granted) return false;
    await setVoiceNoteMode("record");
    await recorder.prepareToRecordAsync();
    kept.current = null;
    recorder.record();
    return true;
  }, [recorder]);

  const finish = useCallback(async (): Promise<string | null> => {
    await recorder.stop();
    // iOS : en mode enregistrement, la lecture sort par l'ecouteur (volume
    // faible). On repasse en lecture seule des l'enregistrement termine.
    await setVoiceNoteMode("listen");
    return recorder.uri;
  }, [recorder]);

  useOnCallStart(
    useCallback(() => {
      if (recorder.isRecording) kept.current = finish().catch(() => recorder.uri);
    }, [recorder, finish]),
  );

  /** Arrete et renvoie l'URI du fichier enregistre. */
  const stop = useCallback(async (): Promise<string | null> => {
    const note = kept.current;
    kept.current = null;
    return note ?? finish();
  }, [finish]);

  return {
    isRecording: state.isRecording,
    durationMillis: state.durationMillis,
    start,
    stop,
  };
}

/**
 * Lecture d'une note vocale locale ou distante. `uri` null = aucun lecteur
 * actif. Changer d'`uri` recree le lecteur.
 */
export function useVoiceNotePlayer(uri: string | null | undefined) {
  const player = useAudioPlayer(uri ? { uri } : null);
  const status = useAudioPlayerStatus(player);

  const progress =
    status.duration > 0 ? Math.min(1, status.currentTime / status.duration) : 0;
  const finished =
    status.didJustFinish ||
    (status.duration > 0 && status.currentTime >= status.duration);

  const play = useCallback(async () => {
    if (!uri || blockedByCall()) return;
    await setVoiceNoteMode("listen");
    // Source pas (ou mal) chargee au montage (URL distante lente, sheet
    // ouverte avant l'arrivee de l'URI) : on la recharge au moment du tap,
    // comme le faisait `Sound.createAsync` avant la migration.
    if (!status.isLoaded) player.replace({ uri });
    else if (finished) await player.seekTo(0);
    player.play();
  }, [player, uri, status.isLoaded, finished]);

  const pause = useCallback(() => player.pause(), [player]);

  useOnCallStart(
    useCallback(() => {
      if (player.playing) player.pause();
    }, [player]),
  );

  const toggle = useCallback(async () => {
    if (status.playing) pause();
    else await play();
  }, [status.playing, play, pause]);

  return {
    playing: status.playing,
    progress,
    finished,
    play,
    pause,
    toggle,
  };
}

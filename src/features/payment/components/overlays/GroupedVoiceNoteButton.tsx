"use no memo"; // langue a chaud : le React Compiler figerait les textes t() (cf. architecture/i18n.md)
import { useVoiceNoteRecorder } from "@/src/services/audio/useVoiceNote";
import { DS } from "@/src/theme/ds";
import { t, useLanguage } from "@/src/i18n";
import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, TouchableOpacity } from "react-native";

interface GroupedVoiceNoteButtonProps {
  onChange: (uri: string | null) => void;
  /** Une note est deja enregistree : le bouton le signale. */
  hasVoiceNote?: boolean;
}

/**
 * Bouton micro de `GroupedLocationOverlay` (sorti pour R4) : enregistrement EN
 * PLACE de la note vocale. Un appui demarre, le suivant arrete et remonte
 * l'URI ; un appui long sur une note existante l'efface.
 */
export const GroupedVoiceNoteButton: React.FC<GroupedVoiceNoteButtonProps> = ({
  onChange,
  hasVoiceNote,
}) => {
  useLanguage();
  const recorder = useVoiceNoteRecorder();
  const [recording, setRecording] = React.useState(false);

  const toggleRecording = async () => {
    if (recording) {
      try {
        onChange(await recorder.stop());
      } catch (err) {
        console.error("Failed to stop recording", err);
      } finally {
        setRecording(false);
      }
      return;
    }
    try {
      if (await recorder.start()) setRecording(true);
    } catch (err) {
      console.error("Failed to start recording", err);
    }
  };

  return (
    <TouchableOpacity
      style={[
        styles.voiceBtn,
        (recording || hasVoiceNote) && styles.voiceBtnFilled,
        recording && styles.voiceBtnRecording,
      ]}
      onPress={toggleRecording}
      onLongPress={() => {
        if (!recording && hasVoiceNote) onChange(null);
      }}
      accessibilityLabel={t("Enregistrer une note vocale")}
    >
      <Ionicons
        name={recording ? "stop" : hasVoiceNote ? "mic" : "mic-outline"}
        size={20}
        color={recording || hasVoiceNote ? DS.onInk : DS.accent}
      />
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  /**
   * Meme gabarit que le bouton de validation, cale juste a sa gauche (40 de
   * large + 10 d'ecart). Contour orange au repos, plein une fois enregistree.
   */
  voiceBtn: {
    position: "absolute",
    bottom: 16,
    right: 16 + 40 + 10,
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: DS.accent,
    backgroundColor: DS.accentAlpha(0.06),
    alignItems: "center",
    justifyContent: "center",
  },
  voiceBtnFilled: { backgroundColor: DS.accent },
  /** Enregistrement en cours : rouge, comme un bouton d'arret. */
  voiceBtnRecording: { backgroundColor: DS.danger, borderColor: DS.danger },
});

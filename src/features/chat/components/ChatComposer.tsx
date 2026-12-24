"use no memo"; // langue a chaud : le React Compiler figerait les textes t() (cf. architecture/i18n.md)
import React, { useState } from "react";
import { StyleSheet, TextInput, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { t, useLanguage } from "@/src/i18n";
import { Theme } from "@/src/theme";
import { DS } from "@/src/theme/ds";
import { useChatRecorder, type VoiceNote } from "../hooks/useChatRecorder";
import { ChatRecordingBar } from "./ChatRecordingBar";

/** Limite du serveur. */
const MAX_LENGTH = 2000;

interface Props {
  onSendText: (text: string) => void;
  onSendVoice: (note: VoiceNote) => void;
  /** Avant d'ouvrir le micro : couper la note en cours de lecture. */
  onRecord: () => void;
}

/**
 * Saisie du chat : texte, ou note vocale quand le champ est vide (le bouton
 * devient un micro). Le champ se vide au tap, sans attendre le serveur.
 */
export const ChatComposer: React.FC<Props> = ({ onSendText, onSendVoice, onRecord }) => {
  useLanguage();
  const [draft, setDraft] = useState("");
  const { phase, elapsedMs, start, cancel, finish } = useChatRecorder();
  const empty = !draft.trim();

  const sendText = () => {
    const text = draft.trim();
    if (!text) return;
    setDraft("");
    onSendText(text);
  };

  const record = () => {
    onRecord();
    start();
  };

  const sendVoice = async () => {
    const note = await finish();
    if (note) onSendVoice(note);
  };

  return (
    <View style={styles.root}>
      <View style={styles.row}>
        <TextInput
          style={styles.input}
          value={draft}
          onChangeText={setDraft}
          placeholder={t("Écrivez un message")}
          placeholderTextColor={Theme.colors.gray[500]}
          maxLength={MAX_LENGTH}
          multiline
        />
        <TouchableOpacity
          style={styles.button}
          onPress={empty ? record : sendText}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel={empty ? t("Enregistrer une note vocale") : t("Envoyer")}
        >
          <Ionicons name={empty ? "mic" : "arrow-up"} size={empty ? 20 : 18} color={DS.bg} />
        </TouchableOpacity>
      </View>
      {phase !== "idle" && (
        <ChatRecordingBar
          phase={phase}
          elapsedMs={elapsedMs}
          onCancel={cancel}
          onSend={sendVoice}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Theme.colors.gray[200],
    backgroundColor: DS.bg,
  },
  row: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  input: {
    flex: 1,
    minHeight: 40,
    maxHeight: 110,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: Theme.borderRadius.xl,
    backgroundColor: Theme.colors.gray[100],
    fontSize: 14.5,
    color: DS.ink,
  },
  button: {
    width: 40,
    height: 40,
    borderRadius: Theme.borderRadius.round,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: DS.accent,
  },
});

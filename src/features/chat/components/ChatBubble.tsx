"use no memo"; // langue a chaud : le React Compiler figerait les textes t() (cf. architecture/i18n.md)
import React, { useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { t, useLanguage } from "@/src/i18n";
import { Theme } from "@/src/theme";
import { DS } from "@/src/theme/ds";
import type { ChatTrack } from "../hooks/useChatPlayer";
import type { ChatMessage } from "../types/chat.types";
import { formatDay, formatTime } from "../utils/chatFormat";
import { VoiceNoteBubble } from "./VoiceNoteBubble";

interface Props {
  message: ChatMessage;
  mine: boolean;
  /** Premier message de sa journee : la date est affichee au-dessus. */
  newDay: boolean;
  /** Lecture de cette note vocale, `null` sinon. */
  track: ChatTrack | null;
  onToggleAudio: (message: ChatMessage) => void;
  onRetry: (message: ChatMessage) => void;
}

/**
 * Un message du chat livreur <-> client (copie dediee de `SupportMessageBubble`,
 * R16). La bulle qu'on vient d'envoyer monte en place au tap ; a la reponse du
 * serveur, seule l'icone change. `memo` : seule la bulle concernee se redessine.
 */
export const ChatBubble = React.memo(function ChatBubble({
  message,
  mine,
  newDay,
  track,
  onToggleAudio,
  onRetry,
}: Props) {
  useLanguage();
  const failed = message.status === "failed";
  const rise = useRef(new Animated.Value(message.status === "sending" ? 0 : 1)).current;

  useEffect(() => {
    Animated.timing(rise, {
      toValue: 1,
      duration: 170,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [rise]);

  return (
    <View collapsable={false}>
      {newDay && <Text style={styles.day}>{formatDay(message.createdAt)}</Text>}
      <Animated.View
        style={[
          styles.row,
          mine ? styles.rowMine : styles.rowTheirs,
          {
            opacity: rise.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }),
            transform: [
              { translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) },
            ],
          },
        ]}
      >
        <TouchableOpacity
          style={[styles.bubble, mine ? styles.mine : styles.theirs]}
          onPress={() => onRetry(message)}
          disabled={!failed}
          activeOpacity={0.85}
        >
          {message.kind === "voice" ? (
            <VoiceNoteBubble
              message={message}
              mine={mine}
              track={track}
              onToggle={() => onToggleAudio(message)}
            />
          ) : (
            <Text style={[styles.text, mine && styles.textMine]}>{message.text}</Text>
          )}
          <View style={styles.meta}>
            <Text style={[styles.time, mine && styles.timeMine]}>
              {formatTime(message.createdAt)}
            </Text>
            {mine && (
              <Ionicons
                name={
                  failed
                    ? "alert-circle"
                    : message.status === "sending"
                      ? "time-outline"
                      : "checkmark"
                }
                size={12}
                color={DS.onAccentMuted}
              />
            )}
          </View>
        </TouchableOpacity>
        {failed && (
          <Text style={styles.failed} onPress={() => onRetry(message)}>
            {t("Non envoyé. Touchez pour réessayer.")}
          </Text>
        )}
      </Animated.View>
    </View>
  );
});

const styles = StyleSheet.create({
  day: {
    alignSelf: "center",
    paddingVertical: 10,
    fontSize: 11.5,
    fontWeight: "600",
    color: DS.muted,
  },
  row: { paddingHorizontal: 16, marginBottom: 8 },
  rowMine: { alignItems: "flex-end" },
  rowTheirs: { alignItems: "flex-start" },
  bubble: { maxWidth: "82%", paddingHorizontal: 12, paddingVertical: 9, borderRadius: 18 },
  mine: { backgroundColor: DS.accent, borderBottomRightRadius: 6 },
  theirs: { backgroundColor: Theme.colors.gray[100], borderBottomLeftRadius: 6 },
  text: { fontSize: 14.5, lineHeight: 20, color: DS.ink },
  textMine: { color: DS.bg },
  meta: { flexDirection: "row", alignItems: "center", alignSelf: "flex-end", gap: 4, marginTop: 2 },
  time: { fontSize: 10.5, color: DS.muted },
  timeMine: { color: DS.onAccentMuted },
  failed: { marginTop: 4, fontSize: 11.5, color: DS.danger },
});

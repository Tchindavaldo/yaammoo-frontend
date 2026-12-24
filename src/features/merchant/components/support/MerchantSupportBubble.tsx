"use no memo"; // langue a chaud : le React Compiler figerait les textes t() (cf. architecture/i18n.md)
import { Theme } from "@/src/theme";
import { DS } from "@/src/theme/ds";
import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useRef } from "react";
import { Animated, Easing, Pressable, StyleSheet, Text, View } from "react-native";
import type { MerchantSupportMessage } from "../../types/merchantSupport.types";
import { dateLocale, t, useLanguage } from "@/src/i18n";

const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString(dateLocale(), {
    hour: "2-digit",
    minute: "2-digit",
  });

interface Props {
  message: MerchantSupportMessage;
  /** Tap sur une réponse non envoyée. */
  onRetry?: (message: MerchantSupportMessage) => void;
}

/**
 * Bulle de message côté MARCHAND : la boutique (`support`) est à droite en
 * accent, le client (`user`) à gauche en gris — inverse du rendu client.
 * Une réponse qu'on vient d'écrire monte depuis la saisie dès le tap ; l'horloge
 * devient une coche quand le serveur l'a enregistrée.
 */
export const MerchantSupportBubble: React.FC<Props> = ({ message, onRetry }) => {
  useLanguage();
  const mine = message.author === "support";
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
      <Pressable
        style={[styles.bubble, mine ? styles.mine : styles.theirs]}
        disabled={!failed}
        onPress={() => onRetry?.(message)}
      >
        <Text style={[styles.text, mine && styles.textMine]}>{message.text}</Text>
        <View style={styles.meta}>
          <Text style={[styles.time, mine && styles.timeMine]}>
            {formatTime(message.createdAt)}
          </Text>
          {mine ? (
            <Ionicons
              name={
                failed ? "alert-circle" : message.status === "sending" ? "time-outline" : "checkmark"
              }
              size={12}
              color={DS.onAccentMuted}
            />
          ) : null}
        </View>
      </Pressable>
      {failed ? (
        <Text style={styles.failed}>{t("Non envoyé. Touchez pour réessayer.")}</Text>
      ) : null}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  row: { paddingHorizontal: Theme.spacing.md, marginBottom: Theme.spacing.sm },
  rowMine: { alignItems: "flex-end" },
  rowTheirs: { alignItems: "flex-start" },
  bubble: {
    maxWidth: "82%",
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 18,
  },
  mine: {
    backgroundColor: Theme.colors.primary,
    borderBottomRightRadius: 6,
  },
  theirs: {
    backgroundColor: Theme.colors.gray[100],
    borderBottomLeftRadius: 6,
  },
  text: { fontSize: 14.5, lineHeight: 20, color: Theme.colors.dark },
  textMine: { color: Theme.colors.white },
  meta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    marginTop: 3,
    alignSelf: "flex-end",
  },
  time: { fontSize: 10.5, color: Theme.colors.gray[600] },
  timeMine: { color: DS.onAccentMuted },
  failed: { marginTop: 3, fontSize: 11.5, color: DS.danger },
});

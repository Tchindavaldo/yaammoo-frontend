"use no memo"; // langue a chaud : le React Compiler figerait les textes t() (cf. architecture/i18n.md)
import React, { useLayoutEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { t, useLanguage } from "@/src/i18n";
import { messageKey } from "@/src/services/chat/outgoingMessages";
import { Theme } from "@/src/theme";
import { DS } from "@/src/theme/ds";
import type { ChatTrack } from "../hooks/useChatPlayer";
import type { ChatMessage, ChatSide } from "../types/chat.types";
import { dayOf } from "../utils/chatFormat";
import { ChatBubble } from "./ChatBubble";

/** Bas de liste : au-dela, la personne relit d'anciens messages et on ne la deplace plus. */
const END_PX = 60;
/** Assez loin du bas pour proposer d'y revenir. */
const AWAY_PX = 400;
/** Distance du haut a laquelle la page precedente se charge. */
const OLDER_PX = 240;

interface Props {
  messages: ChatMessage[];
  side: ChatSide;
  track: ChatTrack | null;
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
  onToggleAudio: (message: ChatMessage) => void;
  onRetry: (message: ChatMessage) => void;
}

/**
 * Liste des messages, du plus ancien au plus recent. Elle reste collee au
 * dernier message (envoi, reception, clavier qui s'ouvre) SAUF si la personne
 * est remontee lire plus haut. Les anciens messages s'ajoutent en haut sans
 * bouger ce qui est a l'ecran (`maintainVisibleContentPosition`).
 */
export const ChatMessageList: React.FC<Props> = ({
  messages,
  side,
  track,
  hasMore,
  loadingMore,
  onLoadMore,
  onToggleAudio,
  onRetry,
}) => {
  useLanguage();
  const listRef = useRef<ScrollView>(null);
  /** Colle au bas de la liste. Seul un geste de la personne l'en detache. */
  const stick = useRef(true);
  const dragging = useRef(false);
  /** Premiere position posee : avant, la liste serait vue depuis le haut. */
  const [placed, setPlaced] = useState(false);
  const [away, setAway] = useState(false);
  const [unseen, setUnseen] = useState(false);

  const last = messages[messages.length - 1];
  const lastKey = last ? messageKey(last) : null;
  const seenKey = useRef(lastKey);
  useLayoutEffect(() => {
    if (lastKey === seenKey.current) return;
    seenKey.current = lastKey;
    if (last?.status === "sending") stick.current = true;
    else if (!stick.current && last?.author !== side) setUnseen(true);
  }, [last, lastKey, side]);

  const toEnd = (animated: boolean) => listRef.current?.scrollToEnd({ animated });

  const onContentSizeChange = () => {
    if (!stick.current) return;
    toEnd(placed);
    if (!placed) setPlaced(true);
  };

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
    const fromEnd = contentSize.height - layoutMeasurement.height - contentOffset.y;
    if (dragging.current) stick.current = fromEnd < END_PX;
    setAway(fromEnd > AWAY_PX);
    if (fromEnd < END_PX) setUnseen(false);
    if (placed && contentOffset.y < OLDER_PX) onLoadMore();
  };

  const backToEnd = () => {
    stick.current = true;
    toEnd(true);
  };

  return (
    <View style={styles.root}>
      <ScrollView
        ref={listRef}
        style={[styles.list, !placed && styles.hidden]}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        maintainVisibleContentPosition={{ minIndexForVisible: 0 }}
        scrollEventThrottle={32}
        onScroll={onScroll}
        onScrollBeginDrag={() => {
          dragging.current = true;
        }}
        onScrollEndDrag={(e) => {
          // Sans elan, `onMomentumScrollEnd` ne vient pas toujours.
          if (!e.nativeEvent.velocity?.y) dragging.current = false;
        }}
        onMomentumScrollEnd={() => {
          dragging.current = false;
        }}
        onScrollToTop={() => {
          stick.current = false;
        }}
        onContentSizeChange={onContentSizeChange}
        onLayout={() => {
          if (placed && stick.current) toEnd(false);
        }}
      >
        {messages.map((message, i) => {
          const key = messageKey(message);
          const before = messages[i - 1];
          return (
            <ChatBubble
              key={key}
              message={message}
              mine={message.author === side}
              // Tout premier message charge : sa date peut appartenir a la page d'avant.
              newDay={
                before ? dayOf(before.createdAt) !== dayOf(message.createdAt) : !hasMore
              }
              track={track?.key === key ? track : null}
              onToggleAudio={onToggleAudio}
              onRetry={onRetry}
            />
          );
        })}
      </ScrollView>

      {loadingMore && (
        <View style={styles.older} pointerEvents="none">
          <ActivityIndicator size="small" color={DS.accent} />
        </View>
      )}

      {away && (
        <TouchableOpacity
          style={styles.down}
          onPress={backToEnd}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel={t("Aller aux derniers messages")}
        >
          <Ionicons name="chevron-down" size={20} color={DS.ink} />
          {unseen && <View style={styles.dot} />}
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  list: { flex: 1 },
  hidden: { opacity: 0 },
  content: { paddingTop: Theme.spacing.sm, paddingBottom: Theme.spacing.md },
  older: {
    position: "absolute",
    top: 8,
    alignSelf: "center",
    padding: 6,
    borderRadius: Theme.borderRadius.round,
    backgroundColor: DS.bg,
  },
  down: {
    position: "absolute",
    right: 16,
    bottom: 12,
    width: 38,
    height: 38,
    borderRadius: Theme.borderRadius.round,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: DS.bg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: DS.line,
  },
  dot: {
    position: "absolute",
    top: 0,
    right: 0,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: DS.accent,
  },
});

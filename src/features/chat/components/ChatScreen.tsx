"use no memo"; // langue a chaud : le React Compiler figerait les textes t() (cf. architecture/i18n.md)
import React, { useCallback, useState } from "react";
import { Animated, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useKnownOrder } from "@/src/features/calls/hooks/useKnownOrder";
import { useOrderCall } from "@/src/features/calls/hooks/useOrderCall";
import { canCallAbout } from "@/src/features/calls/utils/orderContact";
import { t, useLanguage } from "@/src/i18n";
import { messageKey } from "@/src/services/chat/outgoingMessages";
import { Theme } from "@/src/theme";
import { DS } from "@/src/theme/ds";
import { useChatPlayer } from "../hooks/useChatPlayer";
import { useConversation } from "../hooks/useConversation";
import { useKeyboardOverlap } from "../hooks/useKeyboardOverlap";
import type { ChatMessage } from "../types/chat.types";
import { ChatComposer } from "./ChatComposer";
import { ChatHeader } from "./ChatHeader";
import { ChatMessageList } from "./ChatMessageList";
import { ChatSkeleton } from "./ChatSkeleton";

interface Props {
  orderId: string;
  driverId: string;
  clientId: string;
  /** Nom deja connu de l'ecran precedent : l'en-tete n'attend pas le serveur. */
  name?: string;
  onClose: () => void;
}

/**
 * Discussion livreur <-> client autour d'une livraison (texte et notes vocales).
 * Meme ecran des deux cotes. Etat et envois : `services/conversationStore.ts`.
 */
export const ChatScreen: React.FC<Props> = ({ orderId, driverId, clientId, name, onClose }) => {
  useLanguage();
  const [headerHeight, setHeaderHeight] = useState(70);
  const { overlap, onPageLayout } = useKeyboardOverlap();
  const { conversation, messages, loaded, error, canWrite, peer, hasMore, loadingMore } =
    useConversation(driverId, clientId, orderId);
  const { track, toggle, stop } = useChatPlayer();
  const { order } = useKnownOrder(orderId);
  const { available, ongoing, starting, phone, call, callByPhone } = useOrderCall(orderId);
  const callable = available && (ongoing || (!!order && canCallAbout(order)));

  const withClient = conversation.side === "driver";
  const role = withClient ? t("Votre client") : t("Votre livreur");
  const title = peer?.name || name || role;

  const onToggleAudio = useCallback(
    (message: ChatMessage) => toggle(messageKey(message), conversation.audioOf(message)),
    [toggle, conversation],
  );

  const onCall = useCallback(() => {
    stop();
    call();
  }, [stop, call]);

  /** Ce que l'app ne peut pas faire, et par ou passer. */
  const notice = () => {
    if (phone) {
      return (
        <TouchableOpacity
          style={[styles.notice, styles.phoneNotice]}
          onPress={callByPhone}
          activeOpacity={0.8}
          accessibilityRole="button"
        >
          <Text style={[styles.noticeText, styles.phoneText]}>
            {withClient
              ? t("Client injoignable par internet")
              : t("Livreur injoignable par internet")}
          </Text>
          <Text style={styles.phoneAction}>{t("Appeler par téléphone")}</Text>
        </TouchableOpacity>
      );
    }
    if (!peer || peer.reachable || !canWrite) return null;
    return (
      <View style={styles.notice}>
        <Text style={styles.noticeText}>
          {withClient
            ? t("Votre client ne reçoit pas les messages de l'app. Préférez un appel.")
            : t("Votre livreur ne reçoit pas les messages de l'app. Préférez un appel.")}
        </Text>
      </View>
    );
  };

  const body = () => {
    if (messages.length > 0) {
      return (
        <ChatMessageList
          messages={messages}
          side={conversation.side}
          track={track}
          hasMore={hasMore}
          loadingMore={loadingMore}
          onLoadMore={conversation.loadMore}
          onToggleAudio={onToggleAudio}
          onRetry={conversation.retry}
        />
      );
    }
    if (error) {
      return (
        <View style={styles.center}>
          <Text style={styles.centerText}>{error}</Text>
          <TouchableOpacity
            style={styles.retry}
            onPress={() => conversation.open(orderId)}
            activeOpacity={0.85}
          >
            <Text style={styles.retryText}>{t("Réessayer")}</Text>
          </TouchableOpacity>
        </View>
      );
    }
    if (!loaded) return <ChatSkeleton />;
    return (
      <View style={styles.center}>
        <Ionicons name="chatbubble-ellipses-outline" size={34} color={DS.faint} />
        <Text style={styles.centerTitle}>
          {withClient ? t("Écrivez à votre client") : t("Écrivez à votre livreur")}
        </Text>
        {canWrite && (
          <Text style={styles.centerText}>
            {t("Précisez l'endroit de livraison, par écrit ou avec une note vocale.")}
          </Text>
        )}
      </View>
    );
  };

  return (
    <View style={styles.root} onLayout={onPageLayout}>
      <View style={[styles.background, { top: headerHeight }]} pointerEvents="none" />
      <ChatHeader
        title={title}
        subtitle={title === role ? undefined : role}
        onCall={callable ? onCall : undefined}
        calling={starting}
        onClose={onClose}
        onHeightChange={setHeaderHeight}
      />
      <View style={[styles.content, { paddingTop: headerHeight + 6 }]}>
        {notice()}
        <View style={styles.body}>{body()}</View>
        <Animated.View style={{ paddingBottom: overlap }}>
          {canWrite ? (
            !(error && !loaded) && (
              <View style={styles.composer}>
                <ChatComposer
                  onSendText={conversation.sendText}
                  onSendVoice={conversation.sendVoice}
                  onRecord={stop}
                />
              </View>
            )
          ) : (
            <Text style={styles.closed}>
              {t("La livraison est terminée : cette discussion est fermée.")}
            </Text>
          )}
        </Animated.View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  background: { position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: DS.bg },
  content: { flex: 1 },
  body: { flex: 1 },
  composer: { paddingBottom: 10 },
  notice: {
    marginHorizontal: 16,
    marginBottom: 4,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: DS.surface,
  },
  noticeText: { fontSize: 12.5, lineHeight: 17, color: DS.text2 },
  phoneNotice: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 11 },
  phoneText: { flex: 1 },
  phoneAction: { fontSize: 13, fontWeight: "700", color: DS.accent },
  center: { flex: 1, alignItems: "center", paddingTop: 48, paddingHorizontal: 32, gap: 8 },
  centerTitle: { fontSize: 15, fontWeight: "700", color: DS.ink, textAlign: "center" },
  centerText: { fontSize: 13, lineHeight: 19, color: DS.muted, textAlign: "center" },
  retry: {
    marginTop: 6,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: Theme.borderRadius.round,
    backgroundColor: DS.surface,
  },
  retryText: { fontSize: 13.5, fontWeight: "700", color: DS.ink },
  closed: {
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Theme.colors.gray[200],
    fontSize: 13,
    lineHeight: 18,
    color: DS.muted,
    textAlign: "center",
  },
});

"use no memo"; // langue a chaud : le React Compiler figerait les textes t() (cf. architecture/i18n.md)
import { Theme } from "@/src/theme";
import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from "react-native";
import { Toast } from "@/src/components/Toast";
import { useKeyboardOffset } from "../hooks/useKeyboardOffset";
import { useSupportConversation } from "../hooks/useSupportConversation";
import type { SupportThread, SupportTopic } from "../types/support.types";
import { messageKey } from "@/src/services/chat/outgoingMessages";
import { SupportComposer } from "./SupportComposer";
import { SupportMessageBubble } from "./SupportMessageBubble";
import { SupportMessagesSkeleton } from "./SupportMessagesSkeleton";
import { SupportTypingBubble } from "./SupportTypingBubble";
import { SupportTopicChips } from "./SupportTopicChips";
import { t, useLanguage } from "@/src/i18n";

interface Props {
  /** `null` = nouveau chat : l'objet reste à choisir. */
  thread: SupportThread | null;
  /** Client connecté ; sans lui aucun envoi n'est possible. */
  userId?: string;
  /** Boutique concernée par la demande ; `null` = plateforme yaammoo. */
  fastFoodId?: string | null;
  /** Hauteur navbar + safe area bas, pour caler la saisie au-dessus. */
  bottomInset?: number;
  /** Remonte l'objet choisi au header (affiché sous le titre). */
  onTopicChange?: (topic: SupportTopic | null) => void;
  /** Remonte le fil créé ou mis à jour à la liste. */
  onThreadUpdated?: (thread: SupportThread) => void;
}

/**
 * Vue conversation.
 *
 * Nouveau chat : la saisie est affichée d'emblée mais BLOQUÉE, avec les chips
 * d'objet juste au-dessus. Un tap sur la saisie déclenche un toast invitant à
 * choisir un objet. La sélection débloque la saisie ; les chips ne disparaissent
 * qu'au PREMIER message envoyé (l'objet passe alors dans le header).
 */
export const SupportChatView: React.FC<Props> = ({
  thread,
  userId,
  fastFoodId = null,
  bottomInset = 0,
  onTopicChange,
  onThreadUpdated,
}) => {
  useLanguage();
  const [topic, setTopic] = useState<SupportTopic | null>(thread?.topic ?? null);
  const [draft, setDraft] = useState("");
  const scrollRef = useRef<ScrollView>(null);
  /** Faux au premier affichage du fil : on se place en bas sans défiler. */
  const settled = useRef(false);
  const listHeight = useRef(0);
  const paddingBottom = useKeyboardOffset(bottomInset + 10);
  const [toast, setToast] = useState<string | null>(null);

  const {
    messages,
    loading,
    error,
    typing,
    send: sendMessage,
    retry,
  } = useSupportConversation({
    userId,
    thread,
    onThreadUpdated,
  });

  useEffect(() => {
    setTopic(thread?.topic ?? null);
    setDraft("");
  }, [thread]);

  useEffect(() => {
    onTopicChange?.(topic);
  }, [topic, onTopicChange]);

  // Fil (re)chargé : on se replace en bas sans défiler toute la conversation.
  useEffect(() => {
    if (loading) settled.current = false;
  }, [loading]);

  // Échec du chargement : toast. Un envoi raté se voit sur sa bulle.
  useEffect(() => {
    if (error) setToast(error);
  }, [error]);

  // Instantané : la bulle est affichée et la saisie vidée dans le même rendu,
  // sans attendre le serveur (cf. `useSupportConversation`).
  const send = () => {
    if (sendMessage(draft, topic, fastFoodId)) setDraft("");
  };

  // Le clavier s'ouvre : la liste rétrécit, les derniers messages restent en vue.
  const onListLayout = (e: LayoutChangeEvent) => {
    const { height } = e.nativeEvent.layout;
    if (height < listHeight.current) scrollRef.current?.scrollToEnd({ animated: false });
    listHeight.current = height;
  };

  // Ouverture d'un fil existant : tant que le GET tourne, on ne montre QUE le
  // squelette — ni texte d'accueil, ni chips, ni saisie, qui apparaîtraient
  // une fraction de seconde avant d'être remplacés par les messages.
  if (loading) {
    return (
      <View style={styles.flex}>
        <SupportMessagesSkeleton />
      </View>
    );
  }

  return (
    <View style={styles.flex}>
      <ScrollView
        ref={scrollRef}
        style={styles.flex}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        onLayout={onListLayout}
        onContentSizeChange={() => {
          scrollRef.current?.scrollToEnd({ animated: settled.current });
          settled.current = true;
        }}
      >
        {messages.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>
              {topic
                ? t("Décrivez votre demande")
                : t("Comment pouvons-nous vous aider ?")}
            </Text>
            <Text style={styles.emptyText}>
              {topic
                ? t("Notre équipe vous répond dans les meilleurs délais.")
                : t("Choisissez l'objet de votre discussion pour démarrer.")}
            </Text>
          </View>
        ) : (
          messages.map((m) => (
            <SupportMessageBubble key={messageKey(m)} message={m} onRetry={retry} />
          ))
        )}
        {typing ? <SupportTypingBubble /> : null}
      </ScrollView>

      <Animated.View style={{ paddingBottom }}>
        {/* Les chips restent tant qu'aucun message n'est parti : l'objet peut
            encore être corrigé. Au 1er envoi elles disparaissent (header). */}
        {messages.length === 0 ? (
          <SupportTopicChips value={topic} onChange={setTopic} />
        ) : null}
        <SupportComposer
          value={draft}
          onChangeText={setDraft}
          onSend={send}
          disabled={!topic}
          placeholder={
            topic ? t("Écrire un message…") : t("Sélectionnez d'abord un objet")
          }
          onBlockedPress={() => setToast(t("Vous devez d'abord sélectionner un objet"))}
        />
      </Animated.View>

      {toast ? (
        <Toast message={toast} type="info" onHide={() => setToast(null)} />
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { paddingTop: Theme.spacing.sm, paddingBottom: Theme.spacing.md },
  empty: {
    paddingTop: 48,
    paddingHorizontal: Theme.spacing.lg,
    alignItems: "center",
    gap: 6,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: Theme.colors.dark,
    textAlign: "center",
  },
  emptyText: {
    fontSize: 13,
    color: Theme.colors.gray[600],
    textAlign: "center",
  },
});

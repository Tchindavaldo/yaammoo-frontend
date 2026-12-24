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
import { useMerchantKeyboardOffset } from "../../hooks/useMerchantKeyboardOffset";
import { useMerchantSupportConversation } from "../../hooks/useMerchantSupportConversation";
import type { MerchantSupportThread } from "../../types/merchantSupport.types";
import { messageKey } from "@/src/services/chat/outgoingMessages";
import { MerchantSupportBubble } from "./MerchantSupportBubble";
import { MerchantSupportComposer } from "./MerchantSupportComposer";
import { MerchantSupportMessagesSkeleton } from "./MerchantSupportMessagesSkeleton";
import { t, useLanguage } from "@/src/i18n";

interface Props {
  thread: MerchantSupportThread;
  /** Compte marchand connecté ; sans lui aucune réponse n'est possible. */
  userId?: string;
  /** Hauteur navbar + safe area bas, pour caler la saisie au-dessus. */
  bottomInset?: number;
  /** Remonte le fil mis à jour à la liste. */
  onThreadUpdated?: (thread: MerchantSupportThread) => void;
}

/**
 * Conversation vue par la BOUTIQUE. Pas de chips d'objet : celui-ci est posé
 * par le client à la création du fil et n'est pas modifiable ici — il est
 * rappelé dans le header.
 */
export const MerchantSupportChatView: React.FC<Props> = ({
  thread,
  userId,
  bottomInset = 0,
  onThreadUpdated,
}) => {
  useLanguage();
  const [draft, setDraft] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const scrollRef = useRef<ScrollView>(null);
  /** Faux au premier affichage du fil : on se place en bas sans défiler. */
  const settled = useRef(false);
  const listHeight = useRef(0);
  // Saisie posee sur la bande safe-area (reservee par ShopPageFrame), sans
  // marge en plus (R19).
  const paddingBottom = useMerchantKeyboardOffset(bottomInset);

  const { messages, loading, error, send: reply, retry } =
    useMerchantSupportConversation({ userId, thread, onThreadUpdated });

  useEffect(() => {
    setDraft("");
  }, [thread]);

  // Fil (re)chargé : on se replace en bas sans défiler toute la conversation.
  useEffect(() => {
    if (loading) settled.current = false;
  }, [loading]);

  // Échec du chargement : toast. Une réponse non partie se voit sur sa bulle.
  useEffect(() => {
    if (error) setToast(error);
  }, [error]);

  // Instantané : la bulle est affichée et la saisie vidée dans le même rendu,
  // sans attendre le serveur (cf. `useMerchantSupportConversation`).
  const send = () => {
    if (reply(draft)) setDraft("");
  };

  // Le clavier s'ouvre : la liste rétrécit, les derniers messages restent en vue.
  const onListLayout = (e: LayoutChangeEvent) => {
    const { height } = e.nativeEvent.layout;
    if (height < listHeight.current) scrollRef.current?.scrollToEnd({ animated: false });
    listHeight.current = height;
  };

  // Ouverture d'un fil : tant que le GET tourne, on ne montre QUE le squelette
  // — ni texte d'accueil, ni barre de réponse, qui apparaîtraient une fraction
  // de seconde avant d'être remplacés par les messages.
  if (loading) {
    return (
      <View style={styles.flex}>
        <MerchantSupportMessagesSkeleton />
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
            {/* Le cas « en chargement » est pris par le squelette au-dessus :
                ici le fil est bel et bien vide. */}
            <Text style={styles.emptyTitle}>{t("Aucun message")}</Text>
            <Text style={styles.emptyText}>
              {t("Répondez au client pour démarrer la discussion.")}
            </Text>
          </View>
        ) : (
          messages.map((m) => (
            <MerchantSupportBubble key={messageKey(m)} message={m} onRetry={retry} />
          ))
        )}
      </ScrollView>

      <Animated.View style={{ paddingBottom }}>
        <MerchantSupportComposer
          value={draft}
          onChangeText={setDraft}
          onSend={send}
        />
      </Animated.View>

      {toast ? (
        <Toast message={toast} type="error" onHide={() => setToast(null)} />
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

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { AppState } from "react-native";
import { useFocusEffect } from "expo-router";
import { useAuth } from "@/src/features/auth/context/AuthContext";
import { useOnlineAccount } from "@/src/hooks/useOnlineAccount";
import { isOnline } from "@/src/services/network";
import { onSocketProven } from "@/src/services/socketProof";
import { useChatUnread } from "../context/ChatContext";
import { dismissChatNotifications } from "../services/chatNotifications";
import { conversationOf } from "../services/conversationStore";
import { chatKey, clearOpenChat, setOpenChat } from "../services/openChat";
import { useReadChatNotification } from "./useReadChatNotification";

/**
 * Conversation affichee : son etat, et sa mise a jour tant que l'ecran est
 * devant (ouverture, retour au premier plan, reconnexion). Le socket ne rejoue
 * pas les messages manques.
 */
export function useConversation(driverId: string, clientId: string, orderId: string) {
  const { userData } = useAuth();
  const { markSeen } = useChatUnread();
  const onlineId = useOnlineAccount();
  const userId = userData?.uid ?? "";
  const conversation = useMemo(
    () => conversationOf({ driverId, clientId }, userId),
    [driverId, clientId, userId],
  );
  const state = useSyncExternalStore(conversation.subscribe, conversation.getState);
  useReadChatNotification(driverId, clientId);

  // Au focus, pas au montage : une seconde conversation peut s'ouvrir par-dessus.
  useFocusEffect(
    useCallback(() => {
      const pair = { driverId, clientId };
      const key = chatKey(pair);
      setOpenChat(key);
      markSeen(pair);
      dismissChatNotifications(pair);
      conversation.setOrder(orderId);
      // App ouverte par une notification : la session arrive un instant plus tard,
      // l'ecran patiente. Hors ligne elle peut tarder une minute : on le dit de suite.
      if (onlineId || !isOnline()) conversation.open();

      const catchUp = () => {
        if (AppState.currentState !== "active") return;
        markSeen(pair);
        dismissChatNotifications(pair);
        if (onlineId) conversation.refresh();
      };
      const app = AppState.addEventListener("change", catchUp);
      const stopProven = onSocketProven(catchUp);
      return () => {
        clearOpenChat(key);
        app.remove();
        stopProven();
      };
    }, [conversation, driverId, clientId, orderId, markSeen, onlineId]),
  );

  return { conversation, ...state };
}

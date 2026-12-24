import { useCallback, useMemo, useSyncExternalStore } from "react";
import { AppState } from "react-native";
import { useFocusEffect } from "expo-router";
import { useAuth } from "@/src/features/auth/context/AuthContext";
import { socketService } from "@/src/services/socket";
import { useChatUnread } from "../context/ChatContext";
import { dismissChatNotifications } from "../services/chatNotifications";
import { conversationOf } from "../services/conversationStore";
import { chatKey, clearOpenChat, setOpenChat } from "../services/openChat";

/**
 * Conversation affichee : son etat, et sa mise a jour tant que l'ecran est
 * devant (ouverture, retour au premier plan, reconnexion). Le socket ne rejoue
 * pas les messages manques.
 */
export function useConversation(driverId: string, clientId: string, orderId: string) {
  const { userData } = useAuth();
  const { markSeen } = useChatUnread();
  const userId = userData?.uid ?? "";
  const conversation = useMemo(
    () => conversationOf({ driverId, clientId }, userId),
    [driverId, clientId, userId],
  );
  const state = useSyncExternalStore(conversation.subscribe, conversation.getState);

  // Au focus, pas au montage : une seconde conversation peut s'ouvrir par-dessus.
  useFocusEffect(
    useCallback(() => {
      const pair = { driverId, clientId };
      const key = chatKey(pair);
      setOpenChat(key);
      markSeen(pair);
      dismissChatNotifications(pair);
      conversation.open(orderId);

      const catchUp = () => {
        if (AppState.currentState !== "active") return;
        markSeen(pair);
        dismissChatNotifications(pair);
        conversation.refresh();
      };
      const app = AppState.addEventListener("change", catchUp);
      const socket = socketService.getSocket();
      socket.on("connect", catchUp);
      return () => {
        clearOpenChat(key);
        app.remove();
        socket.off("connect", catchUp);
      };
    }, [conversation, driverId, clientId, orderId, markSeen]),
  );

  return { conversation, ...state };
}

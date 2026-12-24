import { useCallback } from "react";
import { AppState } from "react-native";
import { useFocusEffect } from "expo-router";
import { useNotifications } from "@/src/features/notifications/hooks/useNotifications";
import { useOnlineAccount } from "@/src/hooks/useOnlineAccount";
import { isChatPush } from "../services/chatNotifications";
import { chatKey } from "../services/openChat";

/**
 * Discussion a l'ecran : sa ligne de la page Notifications passe en « lu », la cloche ne
 * la compte plus. Rejoue quand la liste arrive (app ouverte par la notification) et au
 * retour dans l'app (message recu entre-temps).
 */
export function useReadChatNotification(driverId: string, clientId: string): void {
  const { notifications, isRead, markAsRead } = useNotifications();
  const onlineId = useOnlineAccount();

  useFocusEffect(
    useCallback(() => {
      if (!onlineId) return;
      const key = chatKey({ driverId, clientId });
      const read = () => {
        if (AppState.currentState !== "active") return;
        notifications
          .filter((n) => isChatPush(n) && chatKey(n) === key && !isRead(n))
          .forEach((n) => markAsRead(n.id, n.idGroup));
      };
      read();
      const app = AppState.addEventListener("change", read);
      return () => app.remove();
    }, [notifications, isRead, markAsRead, onlineId, driverId, clientId]),
  );
}

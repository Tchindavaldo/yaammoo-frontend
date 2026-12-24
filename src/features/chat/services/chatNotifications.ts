import * as Notifications from "expo-notifications";
import { pushDataOf } from "@/src/features/notifications/utils/pushData";
import { openPage } from "@/src/services/openPage";
import type { ChatPair } from "../types/chat.types";
import { chatKey, isChatOpen } from "./openChat";

/** Message annonce par une push, ou par une ligne de la page Notifications (donnees du backend). */
interface ChatPush extends ChatPair {
  type: "chat_message";
  orderId: string;
  userId?: string;
}

export const isChatPush = (data: any): data is ChatPush =>
  data?.type === "chat_message" && !!data.orderId && chatKey(data) !== null;

/** La discussion s'ouvre directement : repondre est le but du tap. */
export function openChatPage({ orderId, driverId, clientId }: ChatPush): void {
  openPage({ pathname: "/chat/[orderId]", params: { orderId, driverId, clientId } });
}

export function openChatFromPush(push: ChatPush): void {
  if (!isChatOpen(push)) openChatPage(push);
}

/** Discussion a l'ecran : ses notifications restees sur le telephone n'annoncent plus rien. */
export async function dismissChatNotifications(pair: ChatPair): Promise<void> {
  try {
    const shown = await Notifications.getPresentedNotificationsAsync();
    const key = chatKey(pair);
    await Promise.all(
      shown
        .map((n) => n.request)
        .filter((request) => {
          const data = pushDataOf(request);
          return isChatPush(data) && chatKey(data) === key;
        })
        .map(({ identifier }) => Notifications.dismissNotificationAsync(identifier)),
    );
  } catch (e: any) {
    console.warn("[chat] notifications non retirees", e?.message || e);
  }
}

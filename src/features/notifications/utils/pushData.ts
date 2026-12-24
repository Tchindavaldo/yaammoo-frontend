import type { NotificationRequest } from "expo-notifications";

/**
 * Donnees d'une push (`type`, `orderId`, `userId`…). iPhone : expo-notifications ne remplit
 * `content.data` que pour les push envoyees par Expo ; les notres partent directement par Apple,
 * leurs donnees sont dans `trigger.payload`. Android : `content.data`.
 */
export const pushDataOf = ({ content, trigger }: NotificationRequest): any => ({
  ...((trigger as any)?.payload ?? {}),
  ...(content.data ?? {}),
});

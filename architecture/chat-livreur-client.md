# Chat livreur ↔ client — Frontend

Discussion entre le livreur d'une commande et son client (endroit de livraison,
précisions), par texte et **notes vocales**. Une conversation par couple
livreur + client, commune à toutes leurs commandes. Contrat serveur :
[`BACKEND/architecture/chat-livreur-client.md`](../../BACKEND/architecture/chat-livreur-client.md).

## Écran

`app/chat/[orderId].tsx`, page entière sans navbar (`ShopPageFrame`). Paramètres :
`orderId` (commande qui donne le droit d'écrire), `driverId`, `clientId`, `name`
(affiché tout de suite, avant la réponse du serveur). Le compte connecté doit être
l'un des deux, sinon toast et fermeture.

```
router.push({ pathname: "/chat/[orderId]", params: { orderId, driverId, clientId, name } })
```

Ouverte depuis l'onglet **Contact** d'une commande, ou au tap sur une notification
de message. Une sheet (`<Modal>`) doit être fermée AVANT le push, sinon la page
s'ouvre dessous.

## Fichiers (`src/features/chat/`)

| Fichier | Rôle |
|---|---|
| `services/chatService.ts` | HTTP `/chat` (non lus, page de messages, envoi, lu) |
| `services/conversationStore.ts` | **Source de vérité** d'une conversation : messages, file d'envoi, page précédente |
| `services/openChat.ts` | Conversation affichée (`isChatOpen`) : ni son, ni bandeau, ni notification |
| `services/chatNotifications.ts` | Notification `chat_message` (push, ligne de la page Notifications) : ouverture au tap, retrait du volet |
| `services/unreadWatch.ts` | Un écran de commandes est devant (`showUnread`) : seul moment où les non lus se demandent |
| `context/ChatContext.tsx` | `ChatProvider` : socket `chatMessage`, non lus par couple (`useChatUnread`) |
| `hooks/useConversation.ts` | Branche l'écran sur le store (`useSyncExternalStore`), lu, focus |
| `hooks/useReadChatNotification.ts` | Discussion à l'écran : sa ligne de la page Notifications passe en « lu » |
| `hooks/useChatRecorder.ts` · `useChatPlayer.ts` | Micro (5 min max ; phase `held` : note gardée quand un appel l'arrête) · une seule note lue à la fois |
| `hooks/useKeyboardOverlap.ts` | Hauteur réellement couverte par le clavier |
| `components/` | `ChatScreen`, `ChatHeader` (nom, bouton d'appel), `ChatMessageList`, `ChatBubble`, `VoiceNoteBubble`, `ChatComposer`, `ChatRecordingBar`, `ChatSkeleton` |

## Pourquoi un store hors de React

Quitter la page pendant un envoi ne doit rien perdre : la file continue, l'échec
reste visible au retour. Le store vit au niveau du module et se vide au changement
de compte (`clearConversations`).

## Envoi

Règle commune : [chat-envoi-instantane.md](./chat-envoi-instantane.md) (la bulle part
au tap, un envoi à la fois, échec sous la bulle). En plus ici :

- Chaque message porte un `localId` : renvoyé après une coupure, le serveur rend le
  message déjà enregistré, jamais un doublon.
- Note vocale : la bulle apparaît avec le fichier local (lisible tout de suite),
  l'envoi du fichier puis du message se fait derrière.
- Délai maximum par requête (`AbortController`) : Android n'en pose aucun.

## Réception

Socket `chatMessage` `{ driverId, clientId, message, unread }`, appliqué tel quel (R27),
envoyé seulement à un téléphone qui a prouvé son compte
([socket-events-client.md](./socket-events-client.md)). Il n'est pas rejoué : la page
relit ses derniers messages dès que le compte est prouvé (reconnexion comprise) et au
retour au premier plan.

**Rien à l'ouverture de l'app** : les non lus (`GET /chat`, pastilles des cartes et de
l'onglet Contact) ne se demandent que lorsqu'un écran de commandes est devant. Un nouvel
écran qui montre ces pastilles appelle `useFocusEffect(showUnread)`. Partout ailleurs, la
cloche suffit : 10 s après un message resté non lu, le serveur range **une** ligne par
discussion dans la page Notifications (« Votre livreur Paul vous a écrit. »), que
l'accueil charge déjà.

## Appel depuis la discussion

Bouton d'appel dans l'en-tête, pendant la course seulement. Autre personne
injoignable : `ChatScreen` propose « Appeler par téléphone ». Pendant un appel, ni
lecture, ni micro, ni son de message : le son lui appartient. Une note en cours
d'enregistrement s'arrête et attend l'envoi. Détail : [calls.md](./calls.md).

## Notification touchée

`useNotificationSetup` → `openChatFromPush` ouvre la discussion **directement**
(exception à « un tap ouvre la page Notifications »). Même chose au tap sur sa ligne dans
cette page. App fermée : `src/services/openPage.ts` garde la page demandée jusqu'au
montage des onglets ; la discussion attend alors la session Firebase, un message écrit
entre-temps aussi.

## Clavier

Android 15+ (bord à bord) : la fenêtre n'est plus redimensionnée par le clavier.
`useKeyboardOverlap` mesure ce que le clavier couvre vraiment et réserve exactement
cette hauteur, sur iOS comme sur Android.

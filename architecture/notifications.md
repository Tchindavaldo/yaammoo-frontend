# Notifications — Frontend

Gestion des notifications côté client : récupération, affichage, push (FCM/Expo), deep-linking.

> Pour le backend (routes `/notification`, dispatcher, Firestore), voir [`BACKEND/architecture/notifications.md`](../../BACKEND/architecture/notifications.md).

---

## Tokens — détection hybride

Le hook **`useNotificationSetup.ts`** n'utilise que `expo-notifications`
(`@react-native-firebase/messaging` n'est pas installé) :
- Dev build / production → jeton natif via `getDevicePushTokenAsync()` (FCM sur Android, APNs sur iOS).
- Expo Go → `Notifications.getExpoPushTokenAsync({ projectId })` → token `ExponentPushToken[...]`.

Le backend identifie le format en tête du dispatcher. Le même code frontend fonctionne dans les deux environnements.

---

## NotificationContext

**`src/features/notifications/context/NotificationContext.tsx`**

### State
- `notifications: Notification[]` — toutes les notifs user (hydratées depuis `storage` au mount pour un affichage instantané)
- `loading, error` — fetch state
- `unreadCount: number` — dérivé via le helper `isNotifRead`

### Badge de l'icône d'application

Un `useEffect` du context appelle `Notifications.setBadgeCountAsync(unreadCount)`
à chaque variation du compteur. Piloté **là** et non à la réception d'un push :
le nombre de non-lus bouge aussi à la lecture, au refresh et au catch-up de
retour au premier plan — un badge posé seulement à la réception resterait figé.
L'appel échoue silencieusement sur les launchers Android incompatibles, ce n'est
pas une erreur à remonter au user.

### Format `isRead`
Le champ `isRead` peut être **`boolean | string | string[]`** selon l'historique des données :
- `string[]` — **format actuel** (array des `userId` ayant lu — matche Firestore côté serveur, supporte les groupes de notifs partagées).
- `boolean` ou `string` — anciens formats encore tolérés côté client.

Le helper **`isNotifRead(notif, userId)`** exporté par le context unifie la lecture : tableau → `.includes(uid)`, string → `=== uid`, boolean → direct. Tous les composants UI (liste + sheet) utilisent `useNotifications().isRead` — pas de logique locale dupliquée.

### Methods
- `refresh(quiet?: boolean)` — fetch `/notification/user?userId=...` (flush la queue `markAsRead` d'abord, puis merge les reads optimistes encore en attente pour qu'ils ne soient pas écrasés par la réponse serveur). `quiet=true` = pas de `loading` visible.
- `markAsRead(id, idGroup)` — **update optimiste instantané** : ajoute `userId` dans le tableau `isRead` du state + cache storage (format array, comme le serveur), puis `PUT /notification/markAsRead` en arrière-plan. Si échec réseau → push dans la queue `notif_read_queue` (storage), rejouée au prochain `refresh()`. `pendingReadIdsRef` protège l'optimistic update contre l'écrasement par une réponse serveur lente.
- `addFromSocket(notif)` — injection directe d'une notif reçue via socket dans le state + cache, sans refetch. Utilisé par `useSocketEvents` sur l'event `newNotification`.
- `isRead(notif)` — wrapper mémoïsé autour de `isNotifRead(notif, userData.uid)`.

### Garde-fous anti « la liste s'affiche puis disparaît »

- **Fetch conditionné à `userData.uid`** (et non à `userData` seul, qui peut arriver
  incomplet). Sans `uid`, la requête partait en `userId=undefined` : le backend répond
  `{success:true, data:[]}` — un tableau vide **bien formé** qui écrasait le state ET le
  cache storage. Le flag `didInitialFetchRef` est aussi conditionné à `uid`, sinon il était
  consommé trop tôt et le premier chargement n'avait jamais lieu ; il est **réarmé** à la
  déconnexion.
- **Hydratation storage non destructive** : `hasFreshDataRef` marque l'arrivée d'une donnée
  fraîche (réponse serveur ou `addFromSocket`). L'hydratation depuis le cache étant
  asynchrone, elle n'écrase plus le state si elle se résout après — et n'applique jamais un
  cache vide.
- **Réponse mal formée ignorée** : seul un `Array.isArray(response.data?.data)` déclenche le
  remplacement de la liste.

### Clés storage
- `notifications_cache` — snapshot de la liste (hydratation au mount).
- `notif_read_queue` — `[{id, idGroup?, userId}]` des `markAsRead` en attente de sync réseau.

### Fetch automatique
- **Fetch silencieux au login** (première hydratation depuis le backend après le cache storage).
- **Catch-up silencieux à chaque `socket.connect`** (app killed → push tap → démarrage, reprise après long background, reconnexion réseau) — déclenché par `useSocketEvents` via `refreshNotifications(true)`.
- **Event `isRead` socket** → `refreshNotifications(true)` silencieux (sync multi-device quand un autre appareil lit une notif).
- **Aucun refetch** sur push FCM ou `newNotification` socket — le socket injecte via `addFromSocket`, les pushs FCM foreground présentent une notif locale.
- **Pull-to-refresh manuel** = fetch explicite avec loader visible.

### Monté dans
`app/_layout.tsx` au niveau provider (après AuthProvider + OrderProvider).

---

## Hooks

### useNotifications
**`src/features/notifications/hooks/useNotifications.ts`**
Wrapper simple autour de `useNotificationContext()`. Exporté pour compat.

### useNotificationSetup
**`src/features/notifications/hooks/useNotificationSetup.ts`**

**Init**
- Permission : `services/notificationPermission.ts` (seule demande de l'app) — iOS `requestPermissionsAsync`, Android 13+ `PermissionsAndroid.POST_NOTIFICATIONS` seul (statut relu ensuite, plus de 2e popup). `setup({ prompt })` : `prompt: false` = aucune popup, jeton lu seulement si déjà accordée.
- **Onboarding** : la permission est proposée par l'étape Notifications, qui revient à CHAQUE ouverture de l'app tant qu'elle n'est pas accordée (« Ouvrir les réglages » si refusée définitivement) ([onboarding.md](./onboarding.md)) ; la connexion ne fait que synchroniser le jeton.
- Récupère le token natif (`getDevicePushTokenAsync` — FCM sur Android, APNs hex sur iOS), fallback Expo Push si `EXPO_PUBLIC_USE_EXPO_PUSH=true`.
- Sync token backend : `POST /user/push-token/add` avec `{ token, platform, deviceId }` (Bearer du user courant).

**Gestion locale**
- Après sync, met à jour `userData.pushTokens[]` (`{ token, platform, deviceId, lastSeen }`) dans AuthContext + AsyncStorage (`user_data`).
- Skip re-sync si un token pour ce `deviceId` est déjà dans le tableau.
- Fallback `unsentFcmToken` dans storage si erreur réseau, rejoué au prochain `setup()`.
- `deviceId` = identifiant stable par installation (`src/features/notifications/services/deviceId.ts`, `expo-secure-store`) — survit aux relances, disparaît à la désinstallation. C'est la clé qui rattache un token à CE device, indépendamment du compte connecté.

**Déclenchement de `setup()`**
- `app/_layout.tsx` : à chaque connexion (`isSignedIn` + nouvel `user.uid`), relance `setupNotifications({ prompt: false })` — jamais de popup à la connexion (l'étape « Notifications » de l'onboarding revient à chaque ouverture tant que la permission manque). S'abonne aussi à `onNotificationPermissionGranted` : permission accordée depuis l'onboarding (popup ou retour des réglages) → jeton enregistré tout de suite. Le switch des Settings garde `prompt: true` par défaut.
- ⚠️ **Appel différé** (`NOTIF_SETUP_DELAY_MS` : 900 ms Android, 600 ms iOS). Au
  login, `isSignedIn` bascule pendant que la sheet d'auth est encore en train de
  redescendre ; la popup de permission gèle le thread UI et figeait l'animation
  à mi-course jusqu'à validation. Le timer laisse la transition se terminer.
- ⚠️ La **permission OS est globale à l'app, pas par compte**. Si un premier compte l'a accordée, un second compte connecté sur le même device en hérite automatiquement (l'OS ne redemande pas) — `setup()` retrouve alors `granted` direct et sync juste le token pour le nouveau `uid`.

**Foreground (app ouverte)**
- `addNotificationReceivedListener` : ne déclenche plus de refresh auto (la mise à jour de la liste passe par le socket `newNotification` → `addFromSocket`).
- Message d'une discussion déjà à l'écran (support, livreur ↔ client) : ni son ni bandeau (`inOpenChat`).

**Response (tap sur la notif)**
- `addNotificationResponseReceivedListener` → TOUJOURS la page Notifications, qui
  ouvre le mini sheet de récap (`NotificationDetailSheet`) de cette push
  (`services/pendingPushTap.ts`). Son bouton mène ensuite à la page concernée
  (`getNotificationRoute`), comme depuis la liste.
- **Exceptions, livreur ↔ client** : un message (`type: chat_message`) ouvre directement la
  discussion ([chat-livreur-client.md](./chat-livreur-client.md)), un « Appel manqué »
  (`type: missed_call`) la page d'appel, sans rappeler tout seul ([calls.md](./calls.md)). Le même
  tap, livré deux fois au lancement (écouteur puis dernière réponse), n'ouvre qu'une page. Les deux
  sont aussi rangés dans la page Notifications : la cloche de l'accueil les compte.
- Commande client : `orderId` est ajouté à la route (`/(tabs)/orders?section=…&orderId=…`) ;
  `CartStatusPanel` (hook `useFocusOrderFromNotification`) ouvre la fiche de CETTE
  commande sur son statut réel.
- `data.userId` (destinataire) ≠ compte connecté : push non affichée app ouverte
  (`setNotificationHandler`), pas de sheet au tap. App fermée, c'est l'OS qui
  affiche : seul le backend l'évite.
  Le backend détache aussi le device des autres comptes à chaque `push-token/add`.

**Initial (app killed → ouverte via notif)**
- `getLastNotificationResponseAsync()` au setup → même chemin que le tap (page Notifications + sheet).
- Page hors des onglets (discussion, page d'appel) : `src/services/openPage.ts` la garde jusqu'à ce que les
  onglets soient montés (`onPagesReady`, `app/(tabs)/_layout.tsx`), elle s'ouvre par-dessus le home.

---

## Routing helper

**`src/features/notifications/utils/notificationRouting.ts`**
- `getNotificationRoute(notif)` : si `notif.route` présent, le retourne tel quel (override backend). Sinon mapping par `type`.
- `getNotificationIcon(type)` : retourne le nom d'icône Ionicons selon le type.

### Mapping par `type`

| Type | Route (fallback si pas de `notif.route`) | Usage |
|---|---|---|
| `order_new` | `/(tabs)/boutique` | Marchand — nouvelle commande |
| `order_status` | `/(tabs)/cart?section=finished` | User — transitions statut (sauf processing) |
| `order_delivering` | `/(tabs)/cart?section=finished` | User — en livraison |
| `order_rank_top` | `/(tabs)/cart?section=pending` | User — rang top 5 |
| `order_cancel_by_user` | `/(tabs)/notifications` | Marchand — annulation client |
| `order_cancel_by_merchant` | `/(tabs)/notifications` | User — annulation marchand |
| `bonus` | `/(tabs)/settings?section=bonus` | User — bonus éligible (ouvre UserBonusSheet) |
| `boutique_broadcast` | `/search?shopId=<shopId>` (sinon `?q=<shopName>`), prioritaire sur `notif.route` | User — annonce d'une boutique (image, chip « Voir la boutique », page Recherche sur la boutique) — voir [merchant-broadcast.md](./merchant-broadcast.md) |
| `chat_message` | `/chat/[orderId]`, ouvert directement, depuis la push comme depuis la page (`openChatPage`) | Livreur et client — une ligne par discussion non lue, « lue » dès que la discussion s'ouvre (`useReadChatNotification`) |
| `missed_call` | Tap sur la push : `/call/[orderId]`. Depuis la page Notifications, où il est rangé : la commande (`route` du backend : onglet Commandes pour le client, « Mes livraisons » pour le livreur) | Livreur et client — appel manqué |
| *(inconnu)* | `/(tabs)/notifications` | Fallback |

> Toute notif portant `menuName` (plat) ouvre `/search?q=<plat>` en priorite ;
> une ancienne route backend `…?shop=<nom>` est redirigee vers `/search?q=<nom>`.

### Routes réelles émises par le backend (override via `notif.route`)

Le backend calcule la route précise selon la transition (plus fin que le type seul) :

| Transition (updateOrders) | Route envoyée |
|---|---|
| `pending → processing` | `/(tabs)/cart?section=active` |
| `processing → finished` | `/(tabs)/cart?section=finished` |
| `finished → delivering` | `/(tabs)/cart?section=finished` |
| `delivering → delivered` | `/(tabs)/cart?section=finished` |
| `* → cancelByUser` (→ marchand) | `/(tabs)/notifications` |
| `* → cancelByFastFood` (→ user) | `/(tabs)/notifications` |
| rankQueue top 5, file `pending` | `/(tabs)/cart?section=pending` |
| rankQueue top 5, file `processing` | `/(tabs)/cart?section=active` |

### Query param `?section=`

La page [`app/(tabs)/cart.tsx`](../app/(tabs)/cart.tsx) lit `useLocalSearchParams()` et bascule automatiquement sur l'onglet/section correspondant :

| `section` | Effet |
|---|---|
| `cart` | `currentTab = "cart"` (panier) |
| `pending` / `active` / `finished` / `delivered` | `currentTab = "status"` + `activeStatus = <section>` |
| `bonus` | `/settings?section=bonus` (ouvre UserBonusSheet dans Settings) |

---

## Image dans la notification iOS (Notification Service Extension)

iOS n'affiche l'image d'un push qu'avec une extension. La cible
`NotificationService` (ajoutée par `plugins/withNotificationServiceExtension.js`,
sources dans `plugins/notification-service/`) télécharge `imageUrl` et
l'attache avant l'affichage.

- Appelée seulement si le push porte `mutable-content: 1` : le backend ne le pose
  qu'avec une image ou une boutique expéditrice (section suivante). Les autres
  notifications (marchand, bonus…) ne passent pas par l'extension.
- Sans image, téléchargement raté ou délai iOS (~30 s) dépassé : la notification
  part **telle quelle**, texte seul — jamais bloquée.
- JPEG / PNG / GIF tels quels ; autre format (WebP, HEIC) ré-encodé en JPEG.
- Signature : Xcode Cloud (signature automatique) ; EAS via
  `extra.eas.build.experimental.ios.appExtensions` (app.json), bundle
  `com.rauval.yaammoo.NotificationService`.
- ⚠️ Build native requise (pas d'OTA). Absente d'Expo Go.

---

## Notification d'une boutique : logo en avatar (façon WhatsApp)

Quand une boutique « parle » au client (annonce `boutique_broadcast`, statut de
commande, rang top 1), le push porte `senderId`, `senderName` et
`senderImageUrl` (backend : `helpers/shopSender.js`, logo réduit à 256 px).
La notification s'affiche alors comme un message de la boutique : **logo à
gauche**, **icône de l'app en pastille**, **nom de la boutique en titre**, le
titre d'origine (« Commande prête ») en tête du message. Boutique sans logo :
rien ne change, icône de l'app.

### iOS — notification de communication

Même extension `NotificationService` : elle télécharge le logo (en parallèle
de l'image), donne un `INSendMessageIntent` venant de la boutique puis
`content.updating(from:)`. Exige :

- entitlement `com.apple.developer.usernotifications.communication` et
  `NSUserActivityTypes = [INSendMessageIntent]` (app.json → `ios/yaammoo/`) ;
- `IntentsSupported = [INSendMessageIntent]` dans le plist de l'extension ;
- ⚠️ la capacité **Communication Notifications** activée sur l'App ID
  `com.rauval.yaammoo` (portail Apple), sinon l'export signé échoue.

Refus d'iOS ou échec : notification classique, jamais bloquée.

### Android — conversation (`modules/notification-style/`)

Module Expo local, Android seul, sans JS. Le backend envoie ces push en
**données seules** (sans bloc `notification`, sinon Android les affiche
lui-même app fermée). expo-notifications les présente depuis `title` /
`message` / `channelId` ; le module s'intercale **uniquement à la
présentation** :

| Fichier | Rôle |
|---|---|
| `AndroidManifest.xml` | Récepteur `NOTIFICATION_EVENT` prioritaire (10 > -1 d'Expo) + `FileProvider` des photos |
| `ConversationNotificationsService.kt` | Sous-classe de `NotificationsService` d'Expo : seul le `PresentationDelegate` change |
| `ConversationStyle.kt` | `MessagingStyle` (boutique = `Person` avec le logo rond), raccourci long-lived exclu du lanceur (exigé par Android 11+), photo en message image |
| `NotificationImages.kt` | Téléchargement borné (8 s), décodage réduit, avatar rond, photo partagée via `FileProvider` |

- La notification est d'abord construite par Expo, puis reprise
  (`NotificationCompat.Builder(context, base)`) : tap, routage JS
  (`data.route`) et extras d'Expo sont conservés.
- Boutique sans logo (ou logo introuvable), dès que `senderName` est là :
  icône de l'app, titre **« Boutique · Titre »**, message dessous (BigText) ;
  avec photo, BigPicture avec le message en résumé (sinon Android le masque
  une fois dépliée). Toute exception : notification d'Expo intacte.
- ⚠️ Une version de l'app **sans** le module affiche ces push en notification
  classique, sans la photo.
- ⚠️ Build native requise (EAS). Absent d'Expo Go.

---

## Un appel n'est pas une notification (`modules/voice-call/`)

- **Android** : Firebase ne livre ses messages qu'à UN service de l'app. C'est
  `CallMessagingService` (priorité 10), qui hérite de celui d'Expo, garde les appels et lui rend
  **tout le reste**. Une push Android qui n'arrive plus après une build : regarder là d'abord.
- **iPhone** : un appel passe par une push VoIP (PushKit), avec un autre jeton que celui des
  notifications (`POST /call/device`, jamais `/user/push-token/add`).
- Détail : [calls.md](./calls.md).

---

## Icône de la barre de statut (Android)

Déclarée via le plugin `expo-notifications` dans `app.json` :

```json
["expo-notifications", {
  "icon": "./assets/images/logo-notification-white.png"
}]
```

**Contrainte Android** : l'icône de notification est traitée comme un **masque**
— seule la silhouette alpha est conservée, la couleur du fichier est ignorée.
Elle doit donc être **entièrement blanche sur fond transparent**. Sans cette
déclaration, Android retombe sur l'icône de l'app et affiche généralement un
carré blanc informe.

> `logo-notification-white-distinct.png` existe aussi dans `assets/images/` mais
> contient des pixels non blancs : ne pas l'utiliser pour ce rôle.

### Forme du dessin : compacte, jamais un mot

L'asset portait le logo « yaammoo » complet (ratio 2,6:1). Android inscrit
l'icône dans un **cercle** et la reduit jusqu'a ce que la largeur rentre : un
dessin aussi allonge finissait ecrase et illisible. L'asset porte donc
desormais le **« y » seul** (ratio 0,80, quasi carre), occupant ~2/3 du canevas
— la zone sure Android.

Le sourire du logo a ete essaye et **ecarte** : ratio 3,3:1, encore pire que le
mot entier.

### Generer l'asset

Source **vectorielle** (SVG du « y »), rendue en haute resolution puis reduite
sur un canevas carre de 512 px, dessin centre a 66 % de la largeur. Partir d'un
PNG deja pixelise donne des bords crenelés.

`expo prebuild` decoupe ensuite cet asset en **5 drawables fixes**
(`android/app/src/main/res/drawable-{m,h,xh,xxh,xxxh}dpi/notification_icon.png`,
24 → 96 px). Android ne redimensionne rien a l'affichage : il pioche la densite
de l'ecran. La densite utile maximale est donc 96 px — inutile de monter au-dela
de 512 px pour l'asset source.

> Verifier quelle version tourne reellement sur un appareil : comparer le md5
> des drawables de l'APK installe (`adb pull` du `base.apk`) avec ceux du
> projet. Les variantes se ressemblent trop pour se fier a l'œil.

### ⚠️ Le payload FCM prime, app fermee

**App ouverte**, c'est le JS (`expo-notifications`) qui construit la notif et
prend `default_notification_icon` du manifeste. **App fermee**, le JS ne tourne
pas : Android affiche directement le bloc `notification` du payload FCM, ou le
champ `icon` **ecrase** le defaut du manifeste.

Le backend doit donc envoyer `icon: 'notification_icon'` — voir
`BACKEND/architecture/notifications.md`. Il envoyait `ic_launcher`, opaque sur
toute sa surface : Android n'en gardait que l'alpha et affichait un **rond gris
uni**, uniquement app fermee.

> Consequence pour les tests : une icone qui s'affiche bien app ouverte ne prouve
> rien. Toujours tester **app en arriere-plan** (bouton home — pas
> `am force-stop`, qui bloque la reception FCM jusqu'au prochain lancement
> manuel).

## Composants UI

### NotificationItem
**`src/features/notifications/components/NotificationItem.tsx`**
- Notif compacte (titre + message 2 lignes)
- Icône dépend du type
- Indicateur non-lu + chevron-forward
- Tap → ouvre NotificationDetailSheet

### NotificationDetailSheet
**`src/features/notifications/components/NotificationDetailSheet.tsx`**
- Bottom sheet modal ultra-minimaliste (backdrop semi-opaque + sheet blanc arrondi).
- Layout : handle discret → ligne top (date + titre à gauche, chip "Voir la commande" à droite si orderAction) → message complet.
- Message sélectionnable ; type `Bonus` : liens `https://` touchables (lien de connexion Netflix). Jamais pour une annonce de boutique.
- Pas de bouton "Fermer" — tap backdrop ferme. Pas d'icône ronde, pas de cadre sur l'action.
- Chip "Voir la commande" (pilule primary-tintée) apparaît uniquement si notif liée à une commande (`orderId` ou type `order_*`).
- Tap chip → ferme sheet + `router.push(route)` via `getNotificationRoute`.

### Page Notifications
**`app/(tabs)/notifications.tsx`**
- Header absolute + BlurView : titre + unread count + bouton "Mark all as read"
- SectionList groupée par jour (« Aujourd'hui », « Hier », jour de semaine, puis date) via `utils/groupNotificationsByDate.ts`, en-têtes non collants, avec `paddingTop: HEADER_HEIGHT` et **`progressViewOffset={HEADER_HEIGHT}`** pour que le spinner de pull-to-refresh soit visible sous le header (sinon masqué derrière le blur)
- Pull-to-refresh → `refresh()` avec loader natif visible
- Empty state : "Aucune notification"
- Intègre `NotificationDetailSheet`, sauf pour un message livreur ↔ client : le tap ouvre la discussion

### Switch « Notifications » — Settings
**`app/(tabs)/settings.tsx`**, section Préférences.

Reflète l'état **réel**, pas un booléen local :

```
ON  = permission OS "granted"  ET  un token pour CE deviceId existe dans userData.pushTokens
OFF = sinon (permission refusée, OU permission accordée mais token jamais synced pour ce device)
```

- **Lecture** : `useEffect` au montage + à chaque `navigation.addListener('focus', ...)` (retour depuis les réglages système) + à chaque changement de `userData` (switch de compte). Compare `Notifications.getPermissionsAsync()` et `getDeviceId()` contre `userData.pushTokens`.
- **Tap ON** : rejoue exactement le flux du premier lancement — `useNotificationSetup().setup()` (demande permission native + `syncToken` + màj `userData.pushTokens`) — puis relit l'état réel.
- **Tap OFF** : **purement visuel, non fonctionnel.** Aucune API OS (iOS/Android) ne permet à une app de révoquer sa propre permission de notification par code — seul l'utilisateur peut le faire depuis les réglages système. Décision produit : pas de redirection vers les réglages au tap OFF, le switch retombe simplement à OFF côté état local jusqu'au prochain re-calcul (focus/remount), qui le restaurera à ON si la BD/permission réelle dit toujours ON.
- **Cas multi-comptes sur un même device** : la permission OS est **globale à l'app**, pas par compte. Si le compte A l'a accordée puis qu'on se connecte avec le compte B sur le même téléphone, `setup()` (relancé par `_layout.tsx` à chaque nouvel `uid`) retrouve `granted` sans redemander à l'OS et attache directement le token de ce device au `pushTokens` de B. Le switch de B affichera donc ON même s'il n'a personnellement rien accepté — limite native, non contournable.

---

### Réponse Oui / Non dans la liste (`order_receipt_check`)

Livraison sans scan (backend `architecture/orders.md`, « Livraison sans scan ») : la boutique
dit avoir remis la commande sans pouvoir scanner le QR. La notification porte `orderId` ;
`NotificationItem` affiche `ReceiptCheckAnswer` sous le message : Oui / Non tant que
`order.receiptCheck.status = asked`, puis la réponse donnée. Appel
`POST /order/:orderId/receipt-check { received }`, commande à jour réinjectée
(`upsertOrderFromSocket`). Rien sur l'écran de la commande (choix du 20/12/2026).

## Data flow — exemples

### Commande nouvelle (client achète)
```
frontend: buyOrders() → POST /order/tabs
backend envoie push FCM + socket newNotification au marchand
frontend marchand (app ouverte) :
  - Expo Go : handler expo-notifications → bannière affichée
  - Dev build natif : messaging().onMessage() → scheduleNotificationAsync → bannière locale
  - socket newNotification → NotificationContext.addFromSocket(notif) (injection directe, pas de refetch)
  - /notifications mis à jour en temps réel
frontend marchand (app killed → tap push) :
  - Push OS ouvre l'app
  - getLastNotificationResponseAsync() → router.push('/(tabs)/boutique')
  - socket.connect() → handleConnect → refreshOrders + refreshMerchant + refreshNotifications (catch-up silencieux)
  - → la page cible a son contenu à jour avant même que l'utilisateur ne l'atteigne
```

### Rang top 5
```
backend rankQueue → push uniquement pour rank ≤ 5
frontend user : FCM reçu, tap → '/(tabs)/cart'
```

---

## Clés de design côté client

1. **NotificationContext centralisé** : évite les fetchs dupliqués entre composants.
2. **Compact + Detail** : la liste montre 2 lignes, le sheet montre le message complet + date + action.
3. **Deep-link par type** : jamais de route en dur dans les composants — toujours via `getNotificationRoute`.
4. **Token hybride transparent** : un seul code path Expo Go / Dev build / Prod.
5. **Offline-first markAsRead** : state + storage mis à jour instantanément (format array matchant le serveur), réseau en arrière-plan, queue persistante en cas d'échec. `pendingReadIdsRef` protège contre l'écrasement par un refresh serveur concurrent. Pas de spinner au click.
6. **Helper `isRead` unifié** : `isNotifRead` centralisé dans le context gère tous les formats historiques (boolean/string/array), tous les composants UI l'utilisent via `useNotifications().isRead` — zéro duplication.
7. **Catch-up socket-driven** : pull-to-refresh = fetch explicite utilisateur. Les fetchs automatiques (au login + à chaque reconnect socket) sont **silencieux** (pas de loader). Résultat : aucune UX-pollution par des spinners inattendus.
8. **Deep-link par section** : query param `?section=...` sur `/(tabs)/cart` (pending/active/finished) ou `/(tabs)/settings` (bonus/my-applications) pour cibler sans créer de routes séparées.

---

## Sons personnalisés

Fichiers `assets/sounds/yaammoo_<clé>.wav`, embarqués par le plugin
`expo-notifications` (`sounds` dans `app.json`) : **build natif obligatoire**,
une OTA ne les ajoute pas.

| Clé | Canal Android | Notifications |
|---|---|---|
| `order` | `yaammoo_order` | nouvelle commande, demande de livreur |
| `success` | `yaammoo_success` | paiement réussi, statuts, livraison, rang, bonus, annonces boutique (défaut) |
| `alert` | `yaammoo_alert` | annulations, prix refusé, livreur retiré |
| `message` | `yaammoo_message` | message support / boutique, chat livreur ↔ client, appel manqué |

- Le **backend** choisit le son par `type` (`helpers/notificationSound.js`) et
  envoie `channelId` (Android) + `sound` (iOS). Les canaux sont créés par
  `useNotificationSetup` au démarrage ; `high_priority_channel` est conservé.
- ⚠️ Le son d'un canal Android est figé à sa création : changer un son =
  nouveau fichier ET nouveau canal (`yaammoo_order_v2`), côté app et backend.
- **Android release** : `enableShrinkResourcesInReleaseBuilds` supprime les `res/raw` non référencés dans le code, donc les `.wav` (lus par leur nom). `plugins/withKeepNotificationSounds.js` les déclare en `tools:keep`. Nouveau son = l'ajouter aussi à sa liste `SOUNDS`.
- **Garde build natif** : les canaux à son ne sont créés que si le build natif embarque les `.wav` (`nativeBuildHasSounds()` dans `useNotificationSetup.ts`, via `expo-application`, seuils `SOUNDS_MIN_BUILD`). Sinon un ancien build qui reçoit l'OTA créerait un canal au son par défaut, figé pour toujours ; la push tombe alors dans le canal de secours.
- **iOS (Xcode Cloud)** : le projet `ios/` est versionné et Xcode Cloud ne relance pas `expo prebuild`. Les `.wav` sont donc copiés à la main dans `ios/yaammoo/Supporting/` et déclarés dans `project.pbxproj` (ressources de la cible `yaammoo`). Nouveau son = l'ajouter aussi là, sinon iOS joue le son par défaut.
- **Écran de discussion** : `yaammoo_chat.wav` joué par
  `src/services/audio/chatSound.ts` (`expo-audio`) à l'arrivée d'un message de
  l'autre partie (`useSupportConversation`, `useMerchantSupportConversation`,
  `conversationStore` du chat livreur ↔ client).

## Premier plan : bandeau dans l'app, jamais de notification systeme (20/12/2026)

App ouverte (`AppState` = `active`), `setNotificationHandler` n'affiche AUCUNE notification
systeme (alerte, bandeau, liste) ; `addNotificationReceivedListener` montre `titre : texte` dans
le toast global (`showToast`, haut de l'ecran, glissable), comme WhatsApp. App en arriere-plan
ou fermee : push systeme habituelle, a chaque message. Les reponses du support ne declenchent
aucune push (backend, `architecture/support.md`).

Chat support ouvert (`isSupportChatOpen`, `features/support/services/openSupportThread.ts`) : une notification de type `Support` n'affiche ni bandeau ni son, la reponse se voit deja dans le chat.

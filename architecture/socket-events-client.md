# Socket Events — Frontend (réception)

> Pour la liste des events émis par le backend, voir [`BACKEND/architecture/socket-events.md`](../../BACKEND/architecture/socket-events.md).

## Infrastructure client

- **Singleton socket** : `src/services/socket.ts` — instancie `io(Config.apiUrl)` une seule fois au chargement du module (`socketService.getSocket()`).
- **Handlers globaux** : `src/services/useSocketEvents.ts` — hook monté dans `_layout.tsx` qui abonne le client aux events et dispatch vers les contexts (OrderContext, NotificationContext, MerchantContext, MerchantWalletContext, WalletContext, FastFoodContext).
- **Principe : injection directe du payload (pas de refetch).** Chaque event porte sa donnée complète (`data: order`, `menu`, `data: transaction`, `notification`, …). Le handler l'injecte dans le contexte via une méthode `upsert*FromSocket` / `remove*FromSocket` / `addFromSocket`. Aucun appel HTTP n'est déclenché par un event individuel.
- **Room** : dès que `AuthContext.userData.uid` est dispo, le client `emit('join_user', uid)` → rejoint sa room `userId` (côté backend). Il **prouve** ensuite son compte, une fois à l'accueil : voir « Compte prouvé ».
- **Catch-up sur `connect` (seul refresh restant)** : à chaque (re)connexion, le handler émet `join_user` puis appelle `refreshNotifications(true)`, `refreshOrders(true)`, `refreshMerchant(false)`, `refreshDriver(false)`, `refreshBonuses(true)` et `refreshLoadedSilently()` en mode silencieux pour rattraper les events **fire-and-forget** manqués hors-ligne. Les events **fiabilisés** sont, eux, rejoués par le backend (replay + `__eventId` + ACK) — voir plus bas.

> ⚠️ `refreshLoadedSilently` couvre le **catalogue public** (home, boutique, checkout).
> Ses events sont des broadcasts globaux (`io.emit`) : le backend ne les persiste
> pas et ne les rejoue donc **jamais** au `join_user`. Sans ce refresh,
> `fastfoodUpdated` (nom, photo, horaires), `globalMenuUpdated` (prix, plat),
> `newGlobalMenu`, `globalMenuDeleted` et `newFastfood` étaient perdus dès que
> l'app passait en arrière-plan. Le prix est le cas critique : le backend
> recalcule le total à la commande, donc un prix périmé côté client fait échouer
> le paiement. Un rechargement HTTP couvre les cinq events d'un coup — les
> fiabiliser côté backend coûterait un stockage par utilisateur pour le même
> résultat.
>
> ⚠️ **Surtout pas `refresh()`** : il repart de la première page, allume le
> loader plein écran et tronque la liste — l'utilisateur qui revient dans l'app
> perdrait sa position de scroll et verrait un écran de chargement sur une liste
> déjà affichée. `refreshLoadedSilently()` remplace chaque boutique par sa
> version fraîche **à la même position**. Il enchaîne les pages par curseur
> jusqu'à couvrir tout ce qui est affiché : `limit` est plafonné à **50** par le
> backend, qui rabote silencieusement, donc une requête unique laisserait les
> boutiques au-delà du 50e avec leurs anciens prix. Avec des pages de 3, ce
> plafond ramène un catalogue de 100 boutiques à 2 allers-retours au lieu de 34.
> Une boutique absente de la réponse est **conservée** : la retirer la ferait
> disparaître de l'écran.

> ⚠️ `refreshBonuses` est indispensable au **deep-link depuis une notification push** : ouvrir l'app depuis la notif reconnecte le socket *après* l'event. Le rejeu ne couvre pas tout — `bonus.activation_changed` n'est pas fiabilisé, et `withAck` ignore un `__eventId` déjà vu dans la même session (app en arrière-plan puis rouverte). Sans ce refresh, la page bonus affiche l'état d'avant la notification.

- **Catch-up sur retour au premier plan (`AppState`)** : le `connect` seul ne suffit pas. L'OS (iOS surtout) gèle le JS en arrière-plan et peut couper la websocket **sans que socket.io s'en aperçoive** — au réveil la socket paraît vivante, aucun `connect` ne part, donc aucun rattrapage. Le listener `AppState` rejoue donc `catchUp()` au passage en `active` (ou force `socket.connect()` si le lien est mort, le `connect` qui suit s'en chargeant).

> C'est le cas concret des **identifiants reçus app en arrière-plan** : sans ce listener, taper la notification ramène l'app au premier plan mais la récompense n'apparaît pas.

> ⚠️ **Aucune garde de temps sur le retour au premier plan.** Une garde de 10 s
> (`CATCH_UP_COOLDOWN_MS`) a existé puis a été **retirée** : la télémétrie Sentry
> a montré des retours entièrement ignorés quelques secondes après une
> reconnexion (`disconnect` → `foreground-dead` → `connect` → deux
> `foreground-skipped` à 4 s et 3 s d'intervalle), alors que l'OS avait pu tuer
> le lien entre-temps. Les events tombés pendant ces allers-retours n'étaient ni
> reçus, ni rattrapés. Un rattrapage de trop coûte 5 requêtes silencieuses ; un
> rattrapage manqué coûte un paiement invisible. **Ne pas réintroduire de
> cooldown.**

> ⚠️ **Les commandes sont rechargées AVANT toute logique socket, et AVEC le
> loader.** C'est ce que l'utilisateur regarde en rouvrant l'app : attendre la
> reconnexion, puis le `connect`, puis le `catchUp` différé de 500 ms lui
> laissait des statuts périmés plusieurs secondes, sans aucun signe qu'un
> rafraîchissement était en cours. Le loader part dès la première frame.
> Un drapeau (`ordersJustRefreshed`) empêche le `catchUp` qui suit de refaire
> les mêmes requêtes.
>
> ⚠️ Les deux conventions sont **inversées** : `refreshOrders(quiet)` côté
> client, `refreshMerchant(showLoading)` côté marchand. `refreshOrders(false)` et
> `refreshMerchant(true)` affichent donc tous deux le loader — ce n'est pas une
> faute de frappe.

Le handler traite trois cas :

| Cas | Détection | Traitement |
|---|---|---|
| Lien mort, connu comme tel | `!socket.connected` | `connect()` — son handler fait le catch-up |
| Lien vivant | `socket.connected` | re-`join_user` (rejeu des events non acquittés) + `catchUp()` |
| Lien **zombie** | aucun paquet Engine.IO en 4 s (`PING_TIMEOUT_MS`) | `disconnect()` + `connect()` pour forcer un vrai `connect` |

> **Telemetrie Sentry** (`src/services/socketTelemetry.ts`) : chaque transition
> remonte un evenement (`Socket connect` / `disconnect` avec sa raison /
> `foreground-dead` / `foreground-alive` / `zombie-recycled`). Sans elle,
> impossible de savoir lequel des cas s'est produit quand un utilisateur ne voit
> pas ses events au retour dans l'app — c'est elle qui a identifie le cooldown
> comme cause du silence.
>
> ⚠️ Ces evenements **retirent leur stack trace** (`addEventProcessor`) : tant
> qu'une stack est presente, Sentry titre l'issue d'apres elle (« anonymous ») et
> releguee le message au champ Culprit. `setTransactionName` seul ne corrige pas
> le titre.

> ⚠️ Le cas zombie est **décisif pendant un paiement** : le flux USSD impose à l'utilisateur de quitter l'app, donc `payment.settled` tombe presque toujours en arrière-plan. Une socket vue à tort comme connectée n'entend pas l'event et n'en déclenche pas le rejeu — l'overlay tournerait alors que le paiement a abouti. La sonde écoute le ping/pong natif du moteur (`socket.io.engine`), sans dépendre d'un handler applicatif côté serveur.

---

## Événements reçus → actions

Toutes les actions ci-dessous **injectent le payload directement** dans le contexte (pas de refetch).

| Event reçu | Payload | Action client |
|---|---|---|
| `newUserOrder` | `{ data: order }` | `OrderContext.upsertOrderFromSocket(data)` |
| `userOrderUpdated` | `{ data: order }` | `OrderContext.upsertOrderFromSocket(data)` |
| `userOrdersUpdated` | `{ orders: order[] }` | `OrderContext.upsertOrdersFromSocket(orders)` |
| `newFastFoodOrder` | `{ data: order }` | `MerchantContext.upsertOrderFromSocket(data)` |
| `newFastFoodOrders` | `{ data: order[] }` | `MerchantContext.upsertOrdersFromSocket(data)` |
| `fastFoodOrderUpdated` | `{ data: order }` | `MerchantContext.upsertOrderFromSocket(data)` |
| `fastFoodOrdersUpdated` | `{ orders: order[] }` | `MerchantContext.upsertOrdersFromSocket(orders)` |
| `ordersRankUpdated` | `{ orders: order[] }` | `MerchantContext.upsertOrdersFromSocket(orders)` |
| `newMenu` | `{ data: menu }` | `MerchantContext.upsertMenuFromSocket(data)` |
| `newFastFoodMenu` | `{ menu }` | `MerchantContext.upsertMenuFromSocket(menu)` |
| `fastFoodMenuUpdated` | `{ menuId, menu }` | `MerchantContext.upsertMenuFromSocket(menu)` |
| `fastFoodMenuDeleted` | `{ fastFood, menuId }` | `MerchantContext.removeMenuFromSocket(menuId)` |
| `newGlobalMenu` | `{ menu }` | `FastFoodContext.upsertMenuFromSocket(menu)` (normalisé) |
| `globalMenuUpdated` | `{ menuId, menu }` | `FastFoodContext.upsertMenuFromSocket(menu)` (normalisé) |
| `globalMenuDeleted` | `{ fastFood, menuId }` | `FastFoodContext.removeMenuFromSocket(ffId, menuId)` |
| `newFastfood` | `{ fastFood }` | `FastFoodContext.upsertFastFoodFromSocket(fastFood)` (normalisé) |
| `support.message` | `{ threadId, thread, message }` | `useSupportThreads` / `useMerchantSupportThreads` (liste) + `use*SupportConversation` (fil ouvert, dédup par `id`) |
| `chatMessage` | `{ data: { driverId, clientId, message, unread } }` | `ChatProvider` : store de la conversation (son de discussion si elle est à l'écran), non lus du couple ([chat-livreur-client.md](./chat-livreur-client.md)) |
| `callIncoming` | `{ data: { callId, orderId } }` | `CallProvider`, Android seulement : relit `GET /call/incoming`, puis fait sonner. Reçu aussi dès que le compte est prouvé, si un appel sonne déjà. **Exception voulue à R27** : une clé d'appel ne passe jamais par un socket ([calls.md](./calls.md)) |
| `callUpdated` | `{ data: état de l'appel }` | `CallProvider` → `VoiceCall.updateState` (décroché, refusé, terminé) : plus rapide que la prochaine relève du module natif, qui suffit sans lui |
| `newTransaction` | `{ data: transaction }` | `WalletContext.upsertTransactionFromSocket(data)` (page transactions client) |
| `bonus.stats_updated` | `{ data: { bonusStats } }` | `BonusContext.applyBonusStats(bonusStats)` — solde de TOUS les bonus (map par id) |
| `bonus.claimed` | `{ data: {...} }` | `BonusContext.applyClaimPayload(data)` |
| `bonus.reward_credentials` | `{ data: {...} }` | `BonusContext.applyClaimPayload(data)` — récompense provisionnée (Netflix…) |
| `bonus.armed` / `bonus.disarmed` | `{ data: { bonusId, armed, disarmedBonusIds, deliveryOffer } }` | **Double** : `BonusContext.applyArmPayload(data)` **+** `FastFoodContext.applyDeliveryOffer(data.deliveryOffer)` |
| `bonus.redeemed` | `{ data: { bonusId, code, usageCount, usageLimit, remainingUses, redeemed, expiresAt } }` | `BonusContext.applyRedeemedPayload(data)` ; si épuisé, **+** `FastFoodContext.clearDeliveryOfferForBonus(bonusId)` |
| `bonus.created` | *(aucun payload)* | `BonusContext.refresh(true)` — **broadcast global**, seule exception au principe « pas de refetch » (rien à injecter) |
| `bonus.activation_changed` | `{ data: { bonusId, active, type, name, fastFoodId, fastFoodName, changedAt } }` | `BonusContext.applyActivationPayload(data)` ; si `active: false`, **+** `FastFoodContext.clearDeliveryOfferForBonus(bonusId)` — **broadcast global** (`io.emit`, pas de room) |

> **`bonus.armed` / `bonus.disarmed` — pourquoi deux appels.** Le payload est
> identique à la réponse HTTP de `POST`/`DELETE /bonus/:id/arm`. Le 1er appel met à
> jour l'état du bonus ; le 2nd propage `deliveryOffer` aux fastfoods du contexte —
> sans lui, la livraison offerte resterait invisible **au checkout** (qui lit
> `FastFoodContext`) jusqu'au prochain `GET /fastFood/all`. Détail de la portée :
> [`bonus.md`](bonus.md).
| `wallet.credited` | tous champs, dont `network` (`MTN` \| `ORANGEMONEY`) | `MerchantWalletContext.applyEvent` (patch solde + solde du réseau, payin) — `socketHandlers/bonusWalletEvents.ts` |
| `wallet.withdrawal` | tous champs, dont `fee`, `sourceNetwork`, `newBalances: { mtn, orange }` | `MerchantWalletContext.handleWithdrawalEvent` (patch soldes + overlay ; débit = `amount + fee`) — `socketHandlers/bonusWalletEvents.ts` |
| `wallet.debited` | `amount`, `network`, `newBalance`, `newBalances`, `newBreakdown` | `MerchantWalletContext.applyEvent` (débit hors retrait : frais SMS, soldes absolus) — `socketHandlers/bonusWalletEvents.ts` |
| `newNotification` | `{ notification }` | `NotificationContext.addFromSocket(notif)` |
| `isRead` | `{ notificationId }` | `refreshNotifications(true)` — sync silencieux multi-device |
| `driverLocationUpdated` | `{ data: { driverId, latitude, longitude, accuracy, speed, heading, capturedAt, orderIds[] } }` | **Hors `useSocketEvents`** : écouté par `useOrderTracking` tant que l'onglet « Suivi » est ouvert (comme `driverRatingUpdated` dans `DriverInfoTab`), filtré sur `orderIds`. Fire-and-forget : l'onglet relit `GET /driver/tracking/:orderId` à l'ouverture et au retour au premier plan |
| `newPeriodKeyDelivering` / `removePeriodKeyDelivering` | `{ periodKey }` | Suivi de livraison (log) |
| `newClientIdDelivering` / `removeClientIdDelivering` | `{ clientId }` | Identification livreur (log) |

> **Wallet marchand — pas de loader déclenché par un socket.** `applyEvent` patche
> le solde + la série du jour en local. Seul cas de refetch : si `stats===null`
> (boot non abouti), `applyEvent` appelle `refresh(false)` **silencieux** (sans
> `setLoading`) pour ne pas activer le loader natif du pull-to-refresh de
> `PorteFeuillePanel`. Après un retrait `completed`, la feuille affiche la réussite et se ferme
> au bouton « Fermer », **sans** `refreshAll()` (le socket a déjà tout patché). Aucun autre contexte
> (`Order`, `Merchant`, `Wallet` client, `FastFood`, `Notification`) ne touche
> `setLoading` dans ses handlers `*FromSocket`.

### Events fiabilisés (replay) vs fire-and-forget

- **Fiabilisés** (persistés + rejoués à la reconnexion, avec `__eventId` et `__replay: true`) : `wallet.credited`, `wallet.withdrawal`, `payment.settled`, `newFastFoodOrders`, `userOrderUpdated`, `fastFoodOrderUpdated`, `newFastFoodMenu`, `fastFoodMenuUpdated`, `fastFoodMenuDeleted`, `bonus.reward_credentials`, `bonus.redeemed`. Le dédoublonnage est géré par `withAck` (`src/services/socketAck.ts`).
- **Fire-and-forget** (non rejoués) : `globalMenu*`, `*PeriodKey*`, `*ClientId*`, `ordersRankUpdated`, `driverLocationUpdated`, `chatMessage`, `callIncoming`, `callUpdated` (chat et appels se rattrapent dès que le compte est prouvé). C'est pour eux que le refresh global au `connect` sert de filet de sécurité.

---

## Rooms / authentification client

- Chaque appareil rejoint la room `userData.uid` à la connexion socket.
- Le marchand reçoit ses événements via la room dont l'id correspond à `fastfoods.userId` (même uid).
- Les events globaux (ex: `globalMenuUpdated`) arrivent indépendamment de la room.

### Compte prouvé (`prove_user`)

`join_user` ne porte que l'identifiant du compte, que n'importe qui peut envoyer. Le serveur
n'envoie donc `chatMessage`, `callIncoming` et `callUpdated` qu'à une connexion qui a présenté un
jeton Firebase valide.

- `src/services/useSocketAccount.ts` (monté dans `_layout.tsx`, juste **avant** `useSocketEvents`) :
  preuve à l'accueil, à chaque reconnexion et au retour au premier plan. Changement de compte : la
  connexion se ferme, le téléphone ne reçoit plus rien de l'ancien compte.
- `src/services/socketProof.ts` : `prove_user { token }`, réponse `{ success }`. Refus (jeton alors
  renouvelé) ou silence : nouvel essai après 5, 20 puis 60 s. `onSocketProven(cb)` : le direct est
  rétabli, l'écran concerné relit ce qu'il a pu manquer.
- `src/hooks/useOnlineAccount.ts` : compte connecté **une fois le splash levé et la session
  confirmée par Firebase**, `null` avant. ⚠️ Sous le splash, rien ne part sur internet sauf la
  vérification de version : tout travail de fond lié au compte attend ce hook.
- Rien ne s'affiche, même si la preuve échoue : les autres events arrivent par `join_user`, tant que
  le serveur l'accepte encore (anciennes versions de l'app).

## Reconnexion

- Sur reconnexion, re-join automatique via le handler `connect` dans `useSocketEvents` (émet `join_user`), et nouvelle preuve du compte.
- Catch-up silencieux (notifications, orders, merchant) pour les events fire-and-forget — voir section Infrastructure. Les events fiabilisés sont rejoués par le backend.
- Tous les handlers restent montés via `useSocketEvents` (effet dépendant de `[userData, socket, isMarchand]`) pour éviter les abonnements orphelins.

> ⚠️ **Un `socket.on` = un `socket.off` dans le cleanup.** L'effet rejoue à chaque
> changement de `userData`, et `socket.on` **empile** les handlers au lieu de les
> remplacer. Un event oublié dans le cleanup finit donc exécuté N fois : N ACK
> renvoyés pour le même `__eventId`, et les copies obsolètes travaillent sur un
> `userData` périmé (capturé en closure). Les 3 events bonus souffraient de ce
> défaut. Contrôle rapide, qui doit ne rien renvoyer :
>
> ```bash
> comm -23 <(grep -oP 'socket\.on\("\K[^"]+' src/services/useSocketEvents.ts | sort -u) \
>          <(grep -oP 'socket\.off\("\K[^"]+' src/services/useSocketEvents.ts | sort -u)
> ```
>
> Les handlers sortis dans `src/services/socketHandlers/` se désabonnent eux-mêmes :
> chaque module liste ses events (`EVENTS`) et renvoie sa fonction de cleanup,
> appelée dans celui de `useSocketEvents`. Un event ajouté dans un module doit
> l'être aussi dans son `EVENTS`.

## Piège connu — backends multiples

Le client se connecte à `Config.apiUrl`. En dev local (`192.168.x.x:5000`), le socket est **isolé** du backend de prod (fly.io). Tester un `POST /notification/add` via curl sur la mauvaise URL n'émettra **aucun** event vers l'app. Vérifier `Config.apiUrl` avant tout debug socket.


## Boutiques modifiees : donnees dans le socket (R27)

- `fastfoodUpdated { fastFood }` : VUE HOME complete (prix affiches, zones du regime effectif, menus, note) envoyee par le backend a chaque modification de boutique (fiche, zones / prix / creneaux / express, regime). Appliquee par `upsertFastFoodFromSocket`, sans GET. `deliveryOffer` joint seulement pour une campagne globale ; absent, le bonus du user est garde (une campagne affichee est effacee).
- `fastfoodsHidden { ids }` : boutique modifiee devenue invisible au home -> retiree (`requestFastfoodsRemove`).
- `fastfoodsChanged { ids: null }` : reglage GLOBAL (frais, marges, interrupteur plateforme) -> `refreshLoadedSilently`, silencieux, en arriere-plan (meme rafraichissement qu'au retour au premier plan).

Bus : `src/services/fastfoodRefreshBus.ts`, ecoute par `hooks/useFastFoodRefreshByIds.ts` (FastFoodContext).

Refus de paiement 422 portant `fastFoodIds` (`transactionErrorMessage`, utilise par `useCheckout` et `useCartPayment`) : `GET /fastFood/all?ids=…` en arriere-plan (l'offre du user en depend). Le panier est relu en silence au meme moment (`requestCartRefresh` -> `OrderContext.fetchOrders(true)`) : le backend l'a deja recalcule en base. Codes `price_changed` / `delivery_price_mismatch` / `delivery_mode_changed` (regime vu `order.deliveryBy`, pose par `DesignRouter` -> `useCheckout`, garde par `sanitizeOrder`, ≠ regime actuel) : message « Les prix de livraison de cette boutique viennent de changer… ».


## Panier recalcule par le backend

`userOrderUpdated { data: order }` (deja gere par OrderContext) arrive quand une boutique, un plat ou un reglage global change : prix, course et total a jour. `order.needsReview: true` = plat supprime, prix, extra/boisson coche, zone ou creneau disparus : `CartReviewNotice` affiche « Prix ou livraison changes : modifie cette commande » sur la carte (`CartOrderCard`). L'app renvoie `needsReview: false` a l'enregistrement (`sanitizeOrder`) ; le GET qui suit le remet si le probleme demeure.

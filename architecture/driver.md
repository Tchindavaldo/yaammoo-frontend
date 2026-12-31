# Feature — Driver (délégation de commandes)

## Rôle

Un **driver** (livreur) est un utilisateur à qui un fastFood délègue des commandes,
**une par une** (`Commande.driverId`). Il accède à ses commandes assignées via
**Settings → Livraison → « Mes livraisons »** (`DriverOrdersModal`), groupées comme
la vue "Terminées" du marchand (Express / créneaux + sous-tabs _En attente_ /
_En cours_ / _Terminé_), avec ses propres composants.

> ⚠️ L'ancien **onglet navbar « Livraisons »** a été retiré (navbar trop chargée) :
> `app/(tabs)/driver.tsx` existe toujours mais `href: null` **permanent** dans
> `(tabs)/_layout.tsx` → aucun onglet affiché. Accès unique via Settings.

> **`isDriver` dérivé de `driverId`** : le composant `Settings` utilise
> `!!(userData as any)?.driverId` plutôt que `userData.isDriver` pour éviter les
> incohérences de cache (surtout côté web). `userFirestore.getUser` force aussi
> `rawData.isDriver = !!rawData.driverId`.

**Sous-tabs (statuts EXACTS, alignés sur le marchand)** :
`finished` = **En attente** (à livrer) · `delivering` = **En cours** · `delivered` = **Terminé**.

**Actions carte** : `Lancer` (→ `delivering`), `Terminer` (→ `delivered`). En sous-tab
_Terminé_, la carte affiche un badge **« Livré »** non cliquable (aucune action).
Rôle dérivé de `userData.isDriver` (← `driverId`).

**Suivi en temps réel** : tant qu'une commande est `delivering`, `DriverContext`
(`useDeliveryTrackingSync`) passe la tâche de localisation en **mode livraison**
(position toutes les ~10 s → `POST /driver/location` → socket
`driverLocationUpdated` au client). « Lancer » le démarre, « Terminer » de la
dernière course l'arrête. **Permission** : demandée au tap « Lancer »
(`updateStatus` → `confirmDeliveryLocation()`, avant l'appel API) : écran de
partage de position puis popup système, iOS et Android ; seul moment où le
suivi GPS continu est demandé. Détail : [user-location.md](./user-location.md)
§ Mode livraison ; côté client, onglet « Suivi » ([orders-client.md](./orders-client.md)).

## Délégation (côté marchand)

Le marchand délègue une commande via le `DelegateDriverSheet` (bouton **Lancer** d'une carte
ou **« Lancer tout »** d'un groupe, cf. `orders-merchant.md`) : il choisit **Moi-même**
(→ `delivering`, il livre) ou **un livreur** (→ pose `Commande.driverId`, statut inchangé,
badge « Délégué »). `MerchantContext.delegateOrder(orderId, driverId)` appelle
`merchantService.delegateOrder` (`PUT /order { id, driverId }`) puis patche `driverId` en local.

Côté marchand, le suivi reste complet dans l'onglet « Terminées » (3 sous-tabs) :
**En attente** (`finished`) / **En cours** (`delivering`, vélo) / **Terminé** (`delivered`).

## Arborescence

```
src/features/driver/
├── context/DriverContext.tsx   # orders assignées, updateStatus, upsert socket
├── hooks/useDriver.ts
├── hooks/useShopScanOnly.ts    # boutique relais (`relayShop`) ou WhatsApp (`whatsappOrders`) :
│                                #   GET /fastFood/:id, cache de session → « Scanner » au lieu de « Terminer »
├── services/driverService.ts   # GET /order/driver/:driverId · PUT /order (+driverId)
│                                #   getDriverInfo (GET /driver/:id, scope auto) · rateDriver (POST)
└── components/
    ├── DriverOrdersModal.tsx    # écran "Mes livraisons" (Settings) : header (date · X cmd
    │                            #   en attente), chips boutique en BAS (icône + badge +X),
    │                            #   icône → DriverFilterSheet. PAS de stat-boxes.
    ├── DriverFilterSheet.tsx    # bottom sheet filtres : boutiques (nb en attente) + dates
    ├── DriverOrderPanel.tsx     # clone "Terminées" (groupes + sous-tabs, sans stat-boxes)
    ├── DriverOrderCard.tsx      # carte (Lancer / Terminer ou Scanner / badge "Livré" / détails)
    ├── DriverOrderBottomSheet.tsx # fiche d'une commande (+ .styles.ts, .web.tsx) : voir « Fiche commande »
    ├── DriverOrderSheetHeader.tsx · DriverOrderTabBar.tsx # en-tête (chips du groupe) · onglets (point orange)
    ├── DriverDeliveryTab.tsx · DriverDeliverySteps.tsx · DriverVoiceNote.tsx # onglet « Livraison »
    ├── DriverRouteTab.tsx · DriverRouteMap(.native).tsx · DriverRouteFullMap.tsx # onglet « Itinéraire »
    ├── DriverContactTab.tsx     # onglet « Contact » : appeler le client, lui écrire
    └── DriverCardQrScanner.tsx  # copie R16 de orders/DeliveryQrScanner : bouton « Scanner » de la carte
app/(tabs)/driver.tsx           # route conservée mais HORS navbar (href: null permanent)
```

Provider monté dans `app/_layout.tsx` sous `MerchantProvider`.

**Scanner au lieu de Terminer** (décision du 22/12/2026) : pour une boutique
relais ou WhatsApp, la livraison se valide seulement par le QR du client (le
serveur refuse « livrée » sans QR). La carte montre alors « Scanner », qui ouvre
`DriverCardQrScanner` (WhatsApp prérempli « LIVRÉ … », validé par le serveur).
Les livreurs des boutiques de l'app gardent « Terminer ».

## Fiche commande (`DriverOrderBottomSheet`)

Ouverte par « détails » d'une carte. Copie dédiée (R16) de la fiche marchand, en **lecture
seule** : ni validation, ni annulation, ni corbeille. Un groupe = une chip par commande dans
l'en-tête.

| Onglet | Visible |
|---|---|
| Livraison | toujours |
| **Itinéraire** | tant que la commande n'est pas livrée |
| **Contact** | commande en route (`canWriteAbout`), ou message du client non lu (point orange) |
| Commande | toujours |
| Montant | 2 commandes ou plus dans le même groupe |
| Livreur | `delivering` ou `delivered` (bouton de scan du QR) |

**Livraison** : bloc « À récupérer » (boutique) puis « À livrer » (client), l'arrêt en cours en
orange avec un bouton qui ouvre l'onglet Itinéraire ; dessous, créneau, téléphone, note, message
vocal. La récupération n'a pas de statut propre : « Lancer » (`delivering`) vaut « Récupérée ».

**Itinéraire** : du téléphone du livreur (`useMyPosition`, permission demandée sur la carte si elle
manque) à l'arrêt en cours, tracé par `useTrackingRoute` (partagé avec le suivi client). Un tap
agrandit la carte (plein écran, déplaçable, recentrer). « Google Maps » ouvre la navigation ;
sans position connue, la recherche se fait par nom et adresse (`utils/openGoogleMaps.ts`).
Arrêts construits par `utils/driverStops.ts` + `useDriverStops` : boutique = `pickup` de
`GET /driver/tracking/:orderId` (position de `fastfoods.latitude/longitude`), client = coordonnées
de l'adresse si la commande en porte, sinon sa dernière position connue (`destination`).

**Barre d'onglets** : jamais de défilement. Dès cinq onglets, ils se répartissent sur la largeur
et le texte se réduit (`DriverOrderTabBar`) ; le point orange est hors du flux.

**Contact** : « Appeler » (par internet, pendant la course seulement — [calls.md](./calls.md)) et
« Message » (texte ou note vocale — [chat-livreur-client.md](./chat-livreur-client.md)). La fiche
se ferme AVANT d'ouvrir la discussion, sinon la page s'ouvrirait dessous.

Le livreur d'une boutique WhatsApp reçoit aussi un lien qui ouvre l'app sur la page d'appel
([calls.md](./calls.md)).

## Socket

`useSocketEvents` écoute :

- **Commandes** : `driverOrderAssigned`, `driverOrdersAssigned`, `driverOrderUpdated`.
- **Demandes de livraison** : `driverApplicationCreated` (→ marchand, nouvelle demande),
  `driverApplicationDecided` (→ candidat, accepté/refusé). Payload `{ data: application }`.
  Ces events passent par un **bus** dans `DriverContext`
  (`notifyApplicationEvent` / `register|unregisterApplicationHandler`) ;
  `useStaffDrivers` (écran Personnel, voir [staff.md](./staff.md)) et
  `DriverMyApplicationsModal` s'y abonnent pendant qu'ils sont ouverts et mettent à
  jour leur liste **sans refetch** ; `useStaffPendingCount` (tuile Personnel) y
  recompte les demandes en attente.

Refresh au (re)connect. La **relance** d'une demande met à jour le state local (pas de
GET → pas de pull-refresh visible).

## Notifications

Gérées **côté backend** (push existant) : à l'émission des events, le backend envoie aussi
la notification push au destinataire. Le **clic sur le push** ouvre la page Notifications
(défaut) ; dans le détail, **« Voir plus »** route via `getNotificationRoute` puis Settings
ouvre le bon modal (`?section=drivers` ou `?section=my-applications`).

Types de notif (routing dans `notificationRouting.ts`) :

- `driver_application` (→ marchand) → écran Personnel, onglet Livreurs.
- `driver_application_decided` (→ candidat) → modal Mes demandes.
- `driver_removed` (→ livreur retiré) → modal Mes demandes (`route: settings?section=my-applications`).

> Pas de notif pour les nouvelles commandes déléguées au livreur (non géré pour l'instant).

---

## Multi-boutiques

Un livreur peut servir **plusieurs boutiques**. `driverId` (sur le user) est global ;
c'est `Commande.driverId` qui rattache chaque commande. `GET /order/driver/:driverId`
agrège les commandes de **toutes** ses boutiques.

- **Devenir livreur** : **multi-sélection** de boutiques + un seul envoi (le front
  envoie `fastFoodIds[]`, le backend crée une demande par boutique).
- **Mes livraisons** : **filtre par boutique** (chips en haut) ; le panel filtre sur
  `fastFoodId` via la prop `storeFilter`.

## Devenir livreur (dans Settings)

- **Section user « Livraison »** : si pas livreur → item **« Devenir livreur »**
  (`DriverApplyModal` : liste LOCALE par défaut + recherche SERVEUR debouncée dès la
  saisie, multi-sélection → `POST /driver/apply`). Si `isDriver` → item
  **« Mes livraisons »** (`DriverOrdersModal` : filtre boutique + `DriverOrderPanel`).
- **Section user « Livraison »** : item **« Mes demandes »** (`DriverMyApplicationsModal`)
  — le user voit le statut de ses demandes (en attente / acceptée / refusée) et peut
  **relancer** une demande refusée.
- **Section boutique** : les livreurs font partie du **Personnel** (item
  « Personnel », `StaffManageModal`, onglet **Livreurs**) — demandes reçues
  (accepter/refuser) + livreurs assignés (retirer). L'ancien `DriverManageModal` est
  supprimé. Détail : [staff.md](./staff.md).

Un user devient livreur quand un marchand **accepte** une de ses demandes (le backend
pose alors `driverId` sur le user).

## Notation & infos livreur (tab « Livreur »)

Le détail commande (bottom sheet) affiche une **tab « Livreur »** si la commande a un
`driverId` ET `status ∈ {delivering, delivered}` :
- **Client** (`OrderBottomSheet`) : infos + **notation** du livreur, plus une tab
  **« Noter »** (plat) si `status === delivered`.
- **Marchand** (`MerchantOrderBottomSheet`) et **livreur** (`DriverOrderBottomSheet`) : infos
  livreur en **lecture seule**.

Composants partagés dans `src/features/orders/components/` : `DriverInfoTab` (prop
`order` + `allowRating`), `RateMenuTab` (notation plat).

**Mise en page `DriverInfoTab`** : ligne haut = identité livreur (nom + note) ; bas en
2 colonnes → **gauche** stats (`myStats` = mes cmd avec ce livreur, sinon `stats`) +
bouton/formulaire de notation ; **droite** = `DeliveryStateCard` : **QR code** (cmd
`delivering`) OU **BikeAnimation + « Livré »** (cmd `delivered`). Côté **client**, le QR
contient le lien WhatsApp `whatsappLink` de `GET /order/:orderId/delivery-code`
(`services/deliveryCodeService.ts`) : message prérempli « LIVRÉ <orderId> <code> » vers le
numéro Yaammoo, le code est affiché sous le QR. Le marchand sans app le scanne avec
l'appareil photo et envoie : la livraison est validée. Le QR ne paie rien, il prouve la
remise. Côté marchand (lecture seule), QR historique `{ orderId, driverId, … }`.
Fichiers sortis de `DriverInfoTab` (R26) : `DriverInfoTab.styles.ts`, `DriverCommentModal.tsx`,
`DeliveryStateCard.tsx`.

Le bouton « Noter » s'affiche selon **`profile.canRate`** (backend : livré ≥1 fois ET pas
encore noté) ; `profile.hasRated` → « Déjà noté ». Scope `public` fournit
`myStats`/`hasRated`/`canRate` ; scopes `merchant`/`self` fournissent `stats` globales.

**⚠️ Notation aussi pour le marchand qui livre lui-même** : `showRateBtn` ne dépend plus de
`!!driverId` mais seulement de `profile?.canRate`. L'endpoint `GET /fastFood/:fastFoodId/delivery-stats`
renvoie `canRate`/`hasRated` dans le scope `client`. Service de notation plat :
`src/features/orders/services/ratingService.ts` (`rateMenu`, `getMenuStats`,
`getMenuRatings`, `getDriverRatings`, `getOrderRating`). Détail des tabs Livreur /
Noter : voir [orders-client.md](orders-client.md).

**Endpoints** (protégés, token Firebase) :
- `GET /driver/:id` → profil, contenu selon scope (`public` / `merchant` / `self`) :
  `{ uid, isDriver, nom, prenom, displayName, photo, ratingAvg, ratingCount, stores[], fastFoodId?, stats? }`.
  `stats = { delivered, inProgress, pending, total }`.
- `GET /fastFood/:fastFoodId/delivery-stats` → stats livraison du marchand, scope `self` ou `client`
  (avec `canRate`, `hasRated`, `myStats`).
- `POST /driver/:id/rating { orderId, value, comment? }` → émet `driverRatingUpdated`.
- `POST /menu/:id/rating { orderId, value, comment? }` → émet `menuRatingUpdated`.
- `GET /driver/:id/ratings`, `GET /menu/:id/ratings` → listes d'avis.

**Sockets `driverRatingUpdated` / `menuRatingUpdated`** (payload
`{ data: { driverId|menuId, ratingAvg, ratingCount, value } }`) : **branchés côté
front**. `DriverInfoTab` écoute `driverRatingUpdated`, `RateMenuTab` écoute
`menuRatingUpdated` → mettent `ratingAvg`/`ratingCount` à jour en direct (dans la vue
+ dans `ratingStatsCache`). Les handlers lisent `payload.data` (fallback `payload`).

**Cache anti-refetch** (`src/features/orders/services/ratingStatsCache.ts`) : les
deux tabs servent le profil depuis un cache mémoire (clé `kind:id:orderId`) → plus
de loader à chaque ré-ouverture, refetch silencieux en fond. Purgé après que l'user
note (`invalidate`) ; patché par les sockets (`patchRating`).

## Backend à créer

- **`Commande.driverId`** : id du driver assigné (assignation par commande).
- **`POST /driver/apply { userId, fastFoodIds[] }`** : crée une demande `pending` par boutique.
  **Idempotent par `(userId, fastFoodId)`** : s'il existe déjà une demande pour ce couple
  (quel que soit son statut, y compris `refused`), la **repasser à `pending`** (upsert) au
  lieu d'en insérer une seconde. Sinon « Relancer » crée un doublon (une ligne `refused`
  - une `pending` pour le même fastfood).
- **`GET /driver/applications/:fastFoodId`** → `{ data: DriverApplication[] }` (demandes reçues).
- **`GET /driver/list/:fastFoodId`** → `{ data: DriverInfo[] }` (livreurs assignés). Forme **à plat** : `{ uid, driverId, isDriver, infos:{nom,prenom,email,numero} }`.
- **`DELETE /driver/:driverId?fastFoodId=`** : retire le livreur de CETTE boutique (le marchand le supprime de son équipe). Ne garder `driverId` sur le user que s'il sert encore ≥1 boutique.
- **`PUT /driver/applications/:applicationId { decision }`** : `accepted` → pose `driverId` sur le user ; `refused` → clôt la demande.
- **`GET /fastfood/search?q=`** → `{ data: StoreOption[] }` (`{id, nom}`) : recherche boutique par nom (pour « Devenir livreur »).
- **`GET /driver/stores/:driverId`** → `{ data: StoreOption[] }` : boutiques servies par le livreur (filtre « Mes livraisons »).
- **`GET /driver/my-applications/:userId`** → `{ data: DriverApplication[] }` (avec `fastFoodName` + `status`) : demandes envoyées par le user (« Mes demandes »). Relance = re-POST `/driver/apply`.
- **`user.driverId`** : identifie le driver ; `GET /user/:uid` le renvoie (front dérive `isDriver`).
- **Assigner** : le fastFood pose `driverId` sur une commande (endpoint au choix, ex `PUT /order { id, driverId }`).
- **`GET /order/driver/:driverId`** → `{ data: Commande[] }` : commandes assignées à ce driver.
- **`PUT /order { id, status, driverId }`** : vérifier l'assignation ; statuts autorisés `delivering`, `finished` ; émettre `userOrderUpdated`, `fastFoodOrderUpdated`, `driverOrderUpdated`.
- **Events commandes** : `driverOrderAssigned` / `driverOrdersAssigned` (à l'assignation), `driverOrderUpdated` (au changement de statut), émis vers la room du livreur.
- **Events demandes** : `driverApplicationCreated` (→ room du marchand) à la création ; `driverApplicationDecided` (→ room du candidat) à accepté/refusé. Payload `{ data: application }`. **Émettre aussi la notification push** au destinataire dans chaque cas.
- **Event retrait** : `driverRemoved` (→ room `uid` du livreur), payload `{ data: { fastFoodId }, role:{isDriver,driverId} }` + push `type: "driver_removed"` (+ notif BD, `route: "settings?section=my-applications"`). Le front purge les commandes de ce fastFood + patch rôle local.
- **Échos MARCHAND (sync multi-device)** — émis vers la room `uid` du **marchand** (en plus de l'event candidat/livreur), pour que ses autres appareils se synchronisent :
  - `merchantDriverApplicationDecided` payload `{ data: application }` — à chaque accept/refuse.
  - `merchantDriverRemoved` payload `{ data: { driverId } }` — à chaque retrait de livreur.

### Temps réel du rôle (isDriver) — 100 % local, PAS de GET
À réception de `driverApplicationDecided` (accepté) ou `driverRemoved`, le front patche
`userData` **localement** depuis le payload (comme tous les autres sockets de l'app, aucun
refetch) → l'onglet **Livraisons** apparaît/disparaît en direct. **Prérequis backend** : ces
deux events doivent joindre `role: { isDriver, driverId }` = l'état résultant du user
(accepté → `{ isDriver:true, driverId }` ; retiré de la dernière boutique →
`{ isDriver:false, driverId:null }`).

> **Rooms = `userId` brut** (marchand / candidat / livreur), via `join_user` — **pas** de
> préfixe `user:` / `driver:`. C'est la convention existante du projet (le front émet
> `socket.emit("join_user", userData.uid)`). Router les events vers `uid` directement.

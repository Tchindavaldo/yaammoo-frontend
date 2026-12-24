# Feature — Orders (côté client)

## Rôle
Gestion de toutes les commandes du client connecté : panier (`pendingToBuy`), en attente (`pending`), en cours (`processing`), terminées, livrées. Inclut le tri par rank pour les files actives.

---

## Arborescence des fichiers

```
yaammoo/src/features/orders/
├── context/
│   └── OrderContext.tsx       # Provider + état global des commandes client
├── hooks/
│   ├── useOrders.ts           # Re-export de useOrdersContext (simplicité d'import)
│   ├── useOrderTracking.ts    # Onglet « Suivi » : GET /driver/tracking + socket driverLocationUpdated + position du client
│   ├── useTrackingRoute.ts    # Itinéraire restant (recalcul seulement hors trajet)
│   ├── useCartFastFoodInfos.ts # Nom + image des boutiques du panier absentes du home (GET /fastFood/:id)
│   ├── useCartFastFoods.ts     # cart.tsx : boutiques du panier (filtre du haut), sélection ; sans logo → photo du plat
│   ├── useCartFilters.ts       # cart.tsx : filtres zone / période / heure (remis à zéro au focus)
│   ├── useKeyboardTracking.ts  # cart.tsx : hauteur animée + visibilité du clavier
│   (+ utils/cartScreenUtils.ts, utils/commonPickup.ts, components/CartDeleteCapsule.tsx,
│    components/CartScreen.styles.ts ; parcours « commander » : payment/hooks/useCartOrderFlow.ts)
│   └── useClientFilterOptions.ts # Options + compteurs du ClientFilterSheet (dates, périodes, chips)
├── services/
│   ├── ratingService.ts       # API notation (menu + livreur) : rate, stats, avis
│   ├── ratingStatsCache.ts    # Cache mémoire des stats notation (anti-refetch/loader)
│   ├── orderTrackingService.ts # GET /driver/tracking/:orderId + types LatLng / DriverPosition
│   └── routingService.ts      # Itinéraire OpenRouteService (onglet « Suivi »)
├── utils/
│   ├── groupCartOrders.ts     # Regroupe le panier par zone + créneau (clé deliveryGroupKey)
│   ├── buildOrderItems.ts     # Lignes de l'onglet « Commandes » (plat, extras, boissons) + type OrderItem
│   └── trackingEta.ts         # Heure d'arrivée estimée (haversine × 1,3 à 20 km/h), formats heure / « il y a »
└── components/
    ├── CartFastFoodFilter.tsx # Filtre fastfood collant du panier (duplication autonome d'OrderTrackingHeader)
    ├── CartOrderCard.tsx      # Carte commande du PANIER (duplication autonome de ClientOrderCard)
    ├── CartOrderSkeleton.tsx   # Loader squelette du panier (réplique la structure de CartOrderCard pendant le fetch)
    ├── CartFilterChipsRow.tsx # 3 chips de filtre du panier (zone / periode / heure)
    ├── CartFilterOptionsSheet.tsx # Bottom sheet de choix d'une valeur de filtre
    ├── CartZoneFooterBar.tsx  # Recap fixe du panier (total + bouton commander)
    ├── ClientOrderCard.tsx    # Carte commande compacte (liste pending/processing)
    ├── OrderCard.tsx          # Carte commande détaillée (panier pendingToBuy)
    ├── OrderHeader.tsx        # Header de la page orders
    ├── OrderTrackingHeader.tsx # Liste horizontale des fastfoods (avatar + nb cmd + nom) + chips statut
    ├── CartStatusPanel.tsx    # Panneau suivi virtualisé (FlatList, groupes, détail) — onglet « Commandes »
    ├── CartStatusPanel.parts.tsx # GroupSubTabs, buildFlatItems, helpers de dates/périodes/groupage
    ├── DriverInfoTab.tsx      # Tab « Livreur » (infos + stats + notation livreur)
    ├── RateMenuTab.tsx        # Tab « Noter » (image plat + stats + notation plat)
    ├── OrderBottomSheet.tsx   # Bottom sheet détail d'une commande (assemblage : animations, onglets)
    ├── OrderSheetHeader.tsx   # En-tête du sheet : avatar boutique, adresse ou chips « Cmd N » (+N), ou numéro de commande dès qu'il existe
    ├── OrderSheetTabBar.tsx   # Barre d'onglets (défile si trop d'onglets)
    ├── OrderLivraisonTab.tsx  # Tab « Livraison » (+ bouton d'annulation en bas)
    ├── OrderCancelButton.tsx  # « Annuler la commande » (pending) : devis GET /order/cancel-quote, puis PUT /order cancelByUser ; boutique WhatsApp : demande au marchand (cancelRequest) ; bouton colle sous le contenu ; la confirmation (`OrderCancelConfirm`, design StaffConfirmDialog, état dans `hooks/useOrderCancel`) remplace TOUT le contenu de l onglet Livraison
    ├── OrderContactTab.tsx    # Tab « Contact » : appeler le livreur, lui écrire
    ├── OrderCommandesTab.tsx  # Tab « Commandes »
    ├── OrderTrackingTab.tsx   # Tab « Suivi » (carte + arrivée estimée + distance)
    └── OrderTrackingMap(.native).tsx # Carte du suivi : copie R16 de MapComponent (natif), cadre simple (web)
```

> **Suivi des commandes déplacé** : le panier (`cart.tsx`) n'affiche plus que le
> panier (`pendingToBuy`). Le suivi (pending/processing/finished/delivered) vit
> dans `CartStatusPanel`, rendu par l'onglet **« Commandes »** de la navbar
> (`app/(tabs)/orders.tsx`, pour tout utilisateur ; il remplace l'ancien onglet
> Boutique). Deep-links commandes → `/(tabs)/orders?section=pending|active|finished`
> (`?section=` choisit le statut ouvert). Les anciennes routes
> `settings|cart?section=<statut>` envoyées par le backend sont réécrites vers
> cet onglet par `getNotificationRoute`.
>
> Style soft aligné sur le marchand et le panier : bouton filtre blanc à bordure
> grise, chips de statut (`ClientDateChipsRow`) à bordure grise / sélection
> orange léger, `ClientFilterSheet` adouci, `OrderTrackingHeader` repris du
> filtre du panier (cartes blanches, sélection grise, avatar gris, initiales et
> pastille noires).

---

## OrderContext.tsx

**Chemin** : `yaammoo/src/features/orders/context/OrderContext.tsx`

**Provider** : `<OrderProvider>` — à placer haut dans l'arbre.

**Données exposées via `useOrders()`** :

| Propriété | Type | Description |
|---|---|---|
| `orders` | `Commande[]` | Toutes les commandes de l'utilisateur |
| `pendingToBuy` | `Commande[]` | Panier (status `pendingToBuy`) |
| `pending` | `Commande[]` | En attente — **triées par rank ASC** |
| `active` | `Commande[]` | En cours (processing…) — **triées par rank ASC** |
| `finished` | `Commande[]` | Terminées + en livraison |
| `delivered` | `Commande[]` | Livrées |
| `stats` | objet | Comptages et montants par statut |
| `loading` | boolean | Chargement en cours |
| `refreshing` | boolean | ⚠️ Un **refetch des commandes** est en cours (retour dans l'app, pull-to-refresh). Distinct de `loading`, que lèvent AUSSI `addOrder` et `buyOrders` : s'y fier pour masquer l'écran le ferait clignoter pendant un ajout au panier. C'est lui qui déclenche le skeleton plein écran de `cart.tsx` au retour au premier plan — le pull-to-refresh en est exclu, ayant déjà son indicateur natif. |
| `error` | string\|null | Erreur réseau |

**Actions exposées** :

| Méthode | Endpoint | Description |
|---|---|---|
| `refresh(quiet?)` | `GET /order/user/all/:uid` | Recharge toutes les commandes |
| `addOrder(data)` | `POST /order` | Crée une commande |
| `deleteOrder(id)` | `PUT /order` `{status: cancelByUser}` | Annule une commande |
| `updateQuantity(id, qty)` | `PUT /order` `{id, quantity}` | Met à jour la quantité |
| `updateLocalOrder(order)` | — | Met à jour localement sans appel réseau |
| `buyOrders(orders)` | `PUT /order/tabs/:uid` | Passe au statut `pending` (achat panier) |
| `saveOrder(order)` | `PUT /order` | Enregistre une commande du panier **sans l'acheter** — `status` retiré du payload, la commande reste `pendingToBuy` |

**Tri par rank** :
- `getFilteredByStatus()` trie automatiquement par `rank ASC` pour les statuts `pending`, `processing`, `active`, `in_progress`, `accept`
- Les commandes sans `rank` (undefined) apparaissent en dernier (`Infinity`)

**Sanitization dans `buyOrders()`** :
- Strict : seuls les champs connus sont envoyés (pas de champs Firestore internes)
- `delivery` : uniquement les champs pertinents selon `delivery.status` et `delivery.type`
- `menu` : copie légère sans les extras/drinks du menu source

---

## Filtres du panier — CartFilterChipsRow + CartFilterOptionsSheet

**Chemins** : `orders/components/CartFilterChipsRow.tsx`,
`orders/components/CartFilterOptionsSheet.tsx`.

Le panier n'affiche plus de **tableaux par zone** : `cart.tsx` rend une **liste
plate de `CartOrderCard`** (`filteredCartOrders`), sans card ni bandeau.

> ⚠️ `CartOrderCard` est une **duplication autonome** de `ClientOrderCard` : la
> page « État des commandes » garde sa carte **INTACTE**, le panier fait évoluer
> la sienne librement. Écarts actuels du panier : prix masqué (le récap du bas
> porte les montants) et pas de pastille de livraison sur l'avatar.
`CartZoneTable`, `CartZoneChipsRow` et `CartFilterSheet` (+ ses `.parts` /
`.styles` / `CartDateChipsRow`) ont été supprimés, ainsi que la barre de chips
du bas.

**3 chips en tête de liste** — `Zone` / `Période` / `Heure`. Un tap ouvre le
`CartFilterOptionsSheet` de cet axe (sélection UNIQUE, « Toutes » pour effacer) ;
le chip actif porte la valeur choisie et une croix. Les trois axes se composent
**en ET** ; un axe `null` n'impose rien.

| Axe | Valeur dérivée de la commande |
|---|---|
| `zone` | `delivery.zone` / `.location`, sinon « Retrait en boutique » |
| `periode` | « Express » / « Créneau » / « Sur place » |
| `heure` | `delivery.time` / `.hour` (livraison programmée uniquement) |

Les options de chaque sheet sont comptées sur `visibleCartOrders` (**avant**
filtrage), pour que choisir une valeur n'efface pas les autres choix possibles.

## CartZoneFooterBar.tsx (panier)

**Chemin** : `orders/components/CartZoneFooterBar.tsx`

Récap **fixe au-dessus de la navbar** (`bottom: tabBarHeight`), fond `BlurView`
+ voile clair. `cart.tsx` mesure sa hauteur (`filterBarHeight`) et l'ajoute au
`paddingBottom` de la liste.

- **En-tête** à gauche : `ZONE · TYPE · HEURE` du groupe affiché, ou `N ZONES`
  quand plusieurs groupes sont visibles.
- **Ligne** : `TOTAL` (à gauche), `N CMD` + total hors livraison, `LIVRAISON`
  (orange, ou « Offerte » en vert), puis le bouton **commander** à droite.

Il agrège `displayedZoneGroups` (`groupCartOrdersByZone(filteredCartOrders)`) ;
`onPay` paie la zone unique affichée, ou le panier entier si plusieurs.

## CartFastFoodFilter.tsx (panier)

**Chemin** : `yaammoo/src/features/orders/components/CartFastFoodFilter.tsx`

Filtre par boutique en haut du panier, **duplication autonome** du filtre de la
page « État des commandes » (`OrderTrackingHeader`) : les deux évoluent
séparément, aucune modification de l'un n'impacte l'autre.

- **Position collante** : rendu en `position: absolute` sous le `TabHeader`
  (`top: HEADER_HEIGHT`, `zIndex: 999`) — il ne scrolle pas avec la liste.
  `cart.tsx` mesure sa hauteur via `onLayout` (`filterHeight`) et en dérive
  `LIST_TOP = HEADER_HEIGHT + filterHeight`, appliqué au `paddingTop` de la
  `FlatList`, à `scrollIndicatorInsets` et à `progressViewOffset`.
- **Rendu conditionnel** : masqué à 0 ou 1 boutique dans le panier
  (`filterHeight` remis à 0, aucune hauteur réservée).

**Props** — `fastFoods: CartFastFood[]`, `selectedFastFoodId`, `onFastFoodPress`.

| Champ de `CartFastFood` | Source |
|---|---|
| `id` / `name` / `image` | `useFastFoods()` croisé avec `order.fastFoodId` ; boutique absente du home (pagination) → `useCartFastFoodInfos` (`GET /fastFood/:id`, cache module, 1 requête par boutique et par session) |

Style soft : cartes blanches à bordure grise, sélection = fond orange très
léger ; avatar sur fond gris (seules les initiales sont orange) ; pastille de
comptage noire.
| `orderCount` | nombre de commandes `pendingToBuy` de la boutique |
| `total` | `computeCartTotal()` des commandes de la boutique (livraison mutualisée) |

**Effet sur la liste** — la boutique sélectionnée filtre `pendingToBuy` en
`visibleCartOrders`, qui alimente `groupCartOrdersByZone` : seuls les tableaux de
zone de cette boutique sont affichés. Sélection par défaut = première boutique ;
si la boutique courante disparaît du panier, on re-sélectionne la première.

## ClientOrderCard.tsx

**Chemin** : `yaammoo/src/features/orders/components/ClientOrderCard.tsx`

**Props** :
| Prop | Type | Description |
|---|---|---|
| `order` | `Commande` | La commande à afficher |
| `onDelete` | `(id) => void` | Callback suppression |
| `onUpdateQuantity` | `(id, qty) => void` | Callback mise à jour quantité |
| `showActions` | boolean | Affiche les boutons d'action (défaut: false) |
| `hideRanking` | boolean | Cache le badge rank/quantité à droite (défaut: false) |
| `darkPrice` | boolean | Prix en noir au lieu de l'orange (défaut: false) — utilisé **uniquement** par `CartOrderCard` (panier) ; la page état des commandes garde l'orange |
| `onPress` | `() => void` | Pression sur la carte |

**Optimisation** : wrappé dans `React.memo` — évite les re-renders inutiles.

**Ligne groupée (`sheetOrders`)** — mêmes règles que `MerchantOrderCard`, design de la
carte inchangé : le nom du plat est remplacé par `N cmd livrées à <heure>` /
`N cmd livraison express` / `N cmd · pas de livraison` (et `N plat(s) · <livraison>` pour
une commande seule sans extra ni boisson) ; le montant vaut `computeGrandTotal(groupe)` ;
les chips Extras/Boisson totalisent le groupe (placeholders `Aucun`/`Aucune` exclus) et
reprennent le fond neutre + texte noir du marchand.

**Affichage conditionnel (coin bas droit)** :
- `showActions = true` → bouton poubelle
- `hideRanking = true` → badge quantité `x{qty}`
- `status pending|processing` et `order.rank` défini → badge rank `"En attente • 3"`
- Sinon → badge quantité `x{qty}`

**Indicateur livraison** (icône coin bas gauche de l'avatar) :
- `express` → rouge `#dc2626`
- `time` → bleu `#2563eb`
- Autres → gris

**Animation vélo** (`BikeAnimation`) : affichée quand `status === 'delivering'`

---

## CartStatusPanel.tsx

**Chemin** : `yaammoo/src/features/orders/components/CartStatusPanel.tsx`

**Rôle** : Panneau de suivi des commandes (onglets pending/active/finished/delivered).

**Filtre fastfood** : la liste horizontale de `OrderTrackingHeader` pilote le filtrage
(un fastfood est toujours sélectionné, le premier par défaut). Elle est **indépendante
de l'onglet de statut** (elle ne disparaît pas quand on change de chip) ; chaque
mini-card porte une **pastille** = total attente + en cours + terminées **pour la date
sélectionnée**. Changer de chip de statut **conserve la date choisie**. Plus d'accordéon par
boutique, et plus de section « commandes des jours précédents » : les commandes sont
rendues à plat pour la date active (les autres dates passent par le bottom sheet).

Boutique absente du home (pagination) → nom + image via `useCartFastFoodInfos`
(même hook et même cache que le panier).

**Barre de filtres en BAS** (même design que la page marchand) :
`StickyChipsRow` (En Attente / En cours / Terminées) sur fond `BlurView`, avec une
icône `options-outline` qui ouvre le `ClientFilterSheet`.

**ClientFilterSheet** — bottom sheet de filtres du client, **copie autonome** du
sheet marchand. Rien n'est partagé avec `src/features/merchant/` ni avec
`src/features/driver/` : les deux écrans doivent pouvoir diverger sans se casser.

| Fichier | Rôle |
|---|---|
| `ClientFilterSheet.tsx` | Composant + logique du sheet |
| `ClientFilterSheet.parts.tsx` | Sous-composants (`PeriodTile`, `DateScopeCard`, `Row`) et constantes |
| `ClientFilterSheet.styles.ts` | Styles |
| `ClientDateChipsRow.tsx` | Ligne de chips de dates (copie locale de `StickyChipsRow`) |

Mise en page, identique au marchand :
- **Statuts en haut** : chips En Attente / En cours / Terminées, rendus DANS le
  sheet. Leurs badges comptent la date active **toutes périodes confondues** —
  indépendants des cards cochées.
- **Modes de livraison** : cards `Livraison express`, `Récupérer sur place`,
  `Créneaux horaires`, **toujours affichées et dans cet ordre**, `0` compris. La
  card « Créneaux horaires » coche/décoche tous les créneaux en une seule mise à
  jour d'état (`onTogglePeriods`) ; l'ouverture de l'ancien sous-sheet est
  conservée en commentaire.
- **Cards de dates en bas** : `cmd reçu Aujourd'hui` / `Cmd futur non traitées` /
  `Cmd passées non traitées`. Leur badge est un **nombre de commandes** (pas de
  dates) et reste **figé quel que soit le chip de statut** ou les périodes
  cochées ; le libellé de la card « passées » est figé lui aussi.

**Virtualisation** : utilise `FlatList` au lieu de `ScrollView` — seuls les items visibles sont rendus. La hiérarchie (groupes par boutique, sections jours précédents) est aplatie en un tableau d'items typés.

**Optimisations** :
- `React.memo` sur les sous-composants `GroupHeader` et `PastDateHeader`
- `useCallback` sur tous les handlers (toggleGroup, renderItem, etc.)
- Props FlatList : `removeClippedSubviews`, `maxToRenderPerBatch=20`, `windowSize=7`

---

## BikeAnimation.tsx

**Chemin** : `yaammoo/src/features/merchant/components/BikeAnimation.tsx`

**Rôle** : Animation de vélo (roues qui tournent, bobbing, route qui défile) utilisée dans les cartes de commande en livraison.

**Performance 100% thread natif** :
- Rotation des roues via `Animated.View` + `transform: rotate` avec `useNativeDriver: true`
- Bobbing et route via `Animated.View` avec `useNativeDriver: true`
- Cycle de rotation : `Animated.sequence([timing(0→360), timing(360→0, durée=0)])` dans un `Animated.loop`
- SVG des roues : `viewBox="-2 -2 18 18"` pour éviter la coupure du cercle aux bords du SVG
- Rayons avec `strokeLinecap="butt"` pour des extrémités nettes (pas d'arrondi qui dépasse)
- Les composants hors écran sont détruits par `FlatList` → aucune animation en arrière-plan

**Props** :
| Prop | Type | Défaut | Description |
|---|---|---|---|
| `paused` | boolean | false | Stoppe/nettoie toutes les animations |
| `hideLabel` | boolean | false | Cache le label "En route..." |

## DriverInfoTab.tsx

**Chemin** : `yaammoo/src/features/orders/components/DriverInfoTab.tsx`

**Rôle** : Tab « Livreur » affichée dans `OrderBottomSheet` (client) et
`MerchantOrderBottomSheet` (marchand). Visible si `status ∈ {delivering, delivered}`.

**Props** : `order: Commande`, `allowRating?: boolean` (défaut: true).

**Comportement** :
- Si `order.driverId` présent → `GET /driver/:driverId` (scope `public`/`merchant`/`self`)
- Si marchand livre lui-même → `GET /fastFood/:fastFoodId/delivery-stats` (scope `self`/`client`)
- `showRateBtn` affiché si `isDelivered && !!profile?.canRate` (indépendant de `driverId`)
- `submitRating` appelle `POST /driver/:driverId/rating` (livreur délégué uniquement)

**Affichage** :
- Haut : 2 InfoCards à gauche — identité + **Note** (juste `moyenne`, sans le
  nombre de votes) — + zone d'état à droite (QR ou BikeAnimation `paused` si livré).
- Bas : **cards stats individuelles** (titre 2 lignes + chiffre + label) — Cmd
  livré / en cours / en attente + **Nombre de vote** (`ratingCount`) — puis ligne
  de notation (étoiles + bouton commentaire + envoi).

**Overlay commentaire** : `Modal` transparent, blur plein écran en **fondu** piloté
par le clavier (`blurOpacity`), card blanche opaque qui remonte de façon **bornée**
(`interpolate [0,100] → [0,-90]`) — même logique que `CheckoutContactOverlay`.

**Loader d'envoi** : `submitRating` garde un délai minimum (600 ms via `Promise.all`)
pour que le spinner reste visible même si l'API répond instantanément.

**Cache + socket** (voir `ratingStatsCache`) : à la 1ʳᵉ ouverture → loader + GET ;
aux suivantes → affichage instantané depuis le cache + refetch silencieux. Écoute
`driverRatingUpdated` pour mettre `ratingAvg`/`ratingCount` à jour en direct.

## RateMenuTab.tsx

**Chemin** : `yaammoo/src/features/orders/components/RateMenuTab.tsx`

**Rôle** : Tab « Noter » — le client note le **plat** d'une commande livrée.
**Copie fidèle du design de `DriverInfoTab`**, adaptée au menu.

**Props** : `menuId`, `orderId`, `menuName`, `menuImage?` (fallback image depuis
la commande si le backend n'en renvoie pas).

**Chargement** : `GET /menu/:menuId/stats` (`ratingService.getMenuStats`) +
`GET /rating/order/:orderId` (pré-remplissage `menuRating`).

**Affichage** :
- Haut : InfoCards **Plat** + **Note** (`moyenne`) à gauche + **image réelle du
  plat** à droite (`expo-image`, `cachePolicy="memory-disk"`, `transition={0}` →
  pas de flash au remontage). Icône fast-food en dernier recours si aucune image.
- Bas : 3 cards stats individuelles — **Total plat** (`totalOrders`, popularité) /
  **Mes Cmd passées** (`myTotalOrders`) / **Nombre vote** (`ratingCount`).
- Notation identique à `DriverInfoTab` (étoiles + overlay commentaire + envoi 600 ms).

**Auto-notation** : si `scope === "self"` (marchand propriétaire du plat) → message
« Vous ne pouvez pas noter votre propre plat », pas de formulaire.

**Cache + socket** : idem `DriverInfoTab` mais clé `menu:menuId:orderId` et écoute
`menuRatingUpdated`.

**Envoi** : `POST /menu/:menuId/rating` (`ratingService.rateMenu`) — le backend
émet `menuRatingUpdated`.

## ratingService.ts & ratingStatsCache.ts

**Chemin** : `yaammoo/src/features/orders/services/`

**ratingService** :
| Méthode | Endpoint | Description |
|---|---|---|
| `rateMenu(menuId, orderId, value, comment?)` | `POST /menu/:menuId/rating` | Noter un plat |
| `getMenuStats(menuId)` | `GET /menu/:menuId/stats` | Stats plat : `ratingAvg/Count`, `totalOrders`, `myTotalOrders`, `hasRated`, `canRate` (`MenuStatsProfile`) |
| `getMenuRatings(menuId)` | `GET /menu/:menuId/ratings` | Liste des avis d'un plat |
| `getDriverRatings(driverId)` | `GET /driver/:driverId/ratings` | Liste des avis d'un livreur |
| `getOrderRating(orderId)` | `GET /rating/order/:orderId` | Note existante (`menuRating` + `driverRating`) |

> Notation du **livreur** : `rateDriver` / `getDriverInfo` vivent dans
> `driverService` (feature `driver`), pas ici.

**ratingStatsCache** (module singleton, cache mémoire par `(kind, id, orderId)`) :
- `get/set` : sert le profil déjà chargé sans refaire de loader.
- `patchRating(kind, id, avg, count)` : maj de la note en direct (sockets).
- `invalidate(kind, id, orderId)` : purge après que l'user note (refetch propre).

## OrderBottomSheet.tsx

**Chemin** : `yaammoo/src/features/orders/components/OrderBottomSheet.tsx`

Bottom sheet détail d'une commande client. Tabs : Livraison — **Contact** —
Commandes — Montant — **Suivi** — Livreur — Noter (selon la commande).

Le fichier n'est plus qu'un assemblage (animations, choix de l'onglet) : en-tête
`OrderSheetHeader`, barre `OrderSheetTabBar`, onglets `OrderLivraisonTab` /
`OrderContactTab` / `OrderCommandesTab` / `OrderTrackingTab` (découpage R4). Un
onglet devenu invisible (autre commande, statut changé) ramène à Livraison.

### Tab Contact (`OrderContactTab`)
Visible si un livreur est désigné et la commande en route (`canWriteAbout` :
`pending` → `delivering`), ou tant qu'un message du livreur n'est pas lu (point
orange sur l'onglet). Jamais quand la boutique livre elle-même.
- **Appeler** : par internet, pendant la course seulement, grisé avant
  (« Disponible pendant la livraison »). Livreur injoignable : la ligne devient
  « Appeler par téléphone ». Détail : [calls.md](./calls.md).
- **Message** : texte ou note vocale, nombre de non lus. La sheet se ferme avant
  l'ouverture de la discussion ([chat-livreur-client.md](./chat-livreur-client.md)).
- Côté livreur, copie R16 : `DriverContactTab` ([driver.md](./driver.md)).

### Tab Suivi (`OrderTrackingTab`)
Visible si `status === delivering`. **Pas dans la tab Livreur** : `DriverInfoTab`
sert aussi au marchand (`MerchantOrderBottomSheet`), R16.
- **Carte** `OrderTrackingMap` (copie dédiée de `MapComponent`) : marqueur
  livreur (vélo, orange) + adresse de livraison (maison, noire), région
  recalculée pour contenir les deux, interactions coupées. Pastille « Position
  il y a N s » / « En attente de la position du livreur… ».
- **Itinéraire** : `useTrackingRoute` + `services/routingService.ts`
  (OpenRouteService, profil `cycling-regular`, clé `EXPO_PUBLIC_ORS_KEY` →
  `Config.orsKey`, offre gratuite). Tracé orange (`Polyline`). Calculé une fois,
  puis seulement si le livreur s'écarte de > 80 m ou si la destination bouge
  (≥ 30 s entre deux appels) ; entre-temps le tracé est raccourci au point le
  plus proche du livreur et la durée proratisée.
- **Arrivée estimée** (heure + « dans N min ») et **distance** : par la route
  quand l'itinéraire est connu, sinon `trackingEta` (vol d'oiseau × 1,3, moto à
  20 km/h ; la vitesse GPS instantanée est écartée).
- **Données** : `useOrderTracking` — `GET /driver/tracking/:orderId` à
  l'ouverture et au retour au premier plan, puis socket
  `driverLocationUpdated` filtré sur `orderIds`. Destination = position live du
  téléphone si la localisation est autorisée (sans la demander), sinon
  dernière position connue du client côté backend.
- Sans `driverId` (la boutique livre elle-même) : message, pas de carte.
- Côté livreur, l'envoi des positions : [user-location.md](./user-location.md)
  § Mode livraison.

### Tab Livraison
- **Créneau** : mêmes valeurs que le marchand — "Sur place" (pas de `delivery.status`), "Express" (`type === 'express'`), ou `Période (heure)`
- **Carte droite** : s'adapte au type — vélo animé si `delivering`, icône storefront si "Sur place", flash si Express, clock si programmé
- **Note de livraison** + **Message vocal** (waveform + play/pause)

### Tab Commandes
- Même rendu que `MerchantOrderCommandesTab` : icônes //, label type (MENU/EXTRA/BOISSON), prix en XAF, total "Total commande"
- Items scrollables dans une card arrondie (fond `#F9FAFB`, borderRadius 16)
- **Ligne Livraison** (zone + prix, ou « Inclus ») affichée sous les items,
  avant le total — `zone`/`deliveryPrice` dérivés de `selectedOrder.delivery.zone`
  / `.prix`. Le `total` client **inclut déjà la livraison** ([useCheckout](checkout.md)),
  donc pas ajouté à nouveau (contrairement au marchand).

### Tab Livreur (`DriverInfoTab`)
Visible si `status === delivering || status === delivered`.
- Infos livreur (nom, note, stats) ou infos marchand si c'est lui qui livre
- **Notation** : bouton « Noter » apparaît si `profile?.canRate` (scope `public` pour livreur, `client` pour marchand)
- QR code seul, sans code écrit dessous (delivering), ou BikeAnimation + « Livré » (delivered) — le QR client = lien WhatsApp
  « LIVRÉ <orderId> <code> » (`GET /order/:orderId/delivery-code`), voir [driver.md](driver.md)
  Logo de la boutique au centre (`boutique.logo`, passé par `OrderBottomSheet` → `DriverInfoTab`
  → `DeliveryStateCard`), logo de l'app sinon ; correction d'erreur `H`.
- Vue marchand / livreur (`allowRating={false}`, fiches `MerchantOrderBottomSheet` et
  `DriverOrderBottomSheet`) : à la place du QR, bouton « Scanner le QR du client » → `DeliveryQrScanner` (copie R16 de
  `ShopQrScanner`) : il lit le lien `https://wa.me/…?text=LIVRÉ …` et ouvre WhatsApp avec le
  message prérempli, comme l'appareil photo. Aucune validation dans l'app : le serveur
  vérifie code et expéditeur à la réception.

### Tab Noter (`RateMenuTab`)
Visible si `status === delivered && menuId existe`.
- Image réelle du plat + stats (Total plat / Mes Cmd / Nombre vote) + notation
  (étoiles + commentaire). Design copié sur `DriverInfoTab`. Voir section dédiée.

### Tab Montant (`MontantTab`)
Visible dès que la ligne porte **2 commandes ou plus**. Réutilise tel quel
`MerchantOrderMontantTab` (blocs par `deliveryGroupId`, total général).

**Animations d'ouverture/fermeture** : la translation se fait sur `SCREEN_HEIGHT`,
pas sur `SHEET_HEIGHT` — le contenu peut déborder la hauteur fixe du sheet et
serait resté visible en bas jusqu'au démontage. Fermeture en `Animated.timing`
borné (220 ms) plutôt qu'un `spring`, qui traîne en fin de course. Même logique
que `MerchantOrderBottomSheet` (voir [orders-merchant.md](orders-merchant.md)).

**Navigation multi-commandes** (`allOrders`) : chips **Cmd N** dans le **header**, à la
place de la ligne d'adresse, numérotés par le vrai `rank` et suivis d'un badge `+N` de
débordement — comme le sheet marchand. Plus de barre de pagination en bas, plus de croix :
fermeture par swipe, tap sur l'overlay ou retour Android.

---

## Statuts Commande

```
pendingToBuy  →  pending  →  processing  →  finished  →  delivering  →  delivered
                                                               ↑
                                               (lancé par le marchand)
cancelByUser      (client : seulement depuis pending)
cancelByFastFood  (restaurant : pending, processing ou finished)
```

### Annulation sur demande (boutique WhatsApp, ou toutes)

Toute boutique (par défaut, WhatsApp comme app) :
`PUT /order { status: cancelByUser }` sur une commande `pending` n'annule pas, le backend
envoie une **demande** au marchand (WhatsApp, ou dans l'app : voir
[orders-merchant.md](./orders-merchant.md), « Demande d'annulation »). À la décision,
`userOrderUpdated` déclenche un toast global (`socketHandlers/cancelRequestToast.ts`,
décision de moins d'une minute).
Réponse : `data.cancelRequested = true` ; la commande porte
`cancelRequest: { status: pending | accepted | refused | closed, requestedAt, resolvedAt?, reason? }`
(type `CancelRequest`, `src/types/index.ts`).

| `cancelRequest.status` | `OrderCancelButton` |
|---|---|
| absent / `closed` | bouton « Annuler la commande » |
| `pending` | « En attente de la réponse du marchand », toast « Demande d'annulation envoyée… », le sheet reste ouvert. Passé `resendAt` (délai backend `cancel_request_resend_minutes`), bouton « Renvoyer la demande » à droite (même `PUT /order`, relance au marchand) |
| `refused` | « Le restaurant a refusé l'annulation : la commande est maintenue. » |
| `accepted` | la commande passe `cancelByUser` (bouton masqué) |

La décision arrive par `userOrderUpdated` (commande à jour) et une push
`type: order_cancel_request`. Versioning R11 : sous `cancel_request_min_app_version`
(1.1.5), le backend répond `409` avec le message à la place. Le verrou de concurrence
du backend refuse l'annulation si le marchand a accepté entre-temps (message d'erreur
servi tel quel).

**Files avec rank** : `pending` et `processing` uniquement.

## Numéro de commande et de groupe (backend migration 107)

- `Commande.orderNumber` (DLA-MA2-0012) et `groupNumber` (DLA-MA2-G007), posés par le
  backend au paiement (`utils/orderNumber.ts`) :
  - ligne de liste (`ClientOrderCard`, `listNumberOf`) : numéro du groupe pour une ligne
    groupée, sinon numéro de la commande, à la place du montant, dans tous les onglets (en
    attente, en cours, terminées), dès que le numéro existe. Montant gardé sans numéro ;
  - titre de la fiche (`OrderSheetHeader`) : commande seule → son numéro (sinon le nom de la
    boutique), avec lieu + heure dessous (`utils/deliveryHeadline.ts`) ;
  - puces de la fiche (`OrderSheetHeader`, `orderNumberOf`) : numéro de chaque commande au
    lieu de « Cmd N », dès qu'il existe (« Cmd N » sans numéro).
- Fiche ouverte sur un groupe (`CartStatusPanel` → `hooks/useLiveSheetGroup.ts`) : le
  groupe est relu en direct dans la liste ; une commande livrée sort des puces, la fiche
  se ferme quand le groupe est vide.
- Note : livreur et plat sont notés par cible (une note par client), donc changer de
  commande dans un groupe montre la note déjà donnée, sans double note.
- `useCheckout` envoie `delivery.city` (ville du home) : code ville du numéro.

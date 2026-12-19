# Localisation de l'utilisateur

La position de l'utilisateur connecté est envoyée au backend, qui la garde dans
l'historique `user_locations` (seule table de localisation : rien sur `users`).
Sert au ciblage « Ma ville » des notifications boutique (voir
[merchant-broadcast.md](./merchant-broadcast.md)) et au marketing. Backend :
`BACKEND/architecture/user-location.md`.

## Fichiers

| Fichier | Rôle |
|---|---|
| `src/features/location/hooks/useUserLocationSync.ts` | Capture au premier plan (connexion, retour au premier plan), limite de fréquence ; arrêt d'un suivi continu d'une ancienne version |
| `src/features/location/tasks/backgroundLocationTask.ts` | Tâche arrière-plan (`expo-task-manager`) : livreur en course SEULEMENT (position livreur + historique) ; `start` / `stopDeliveryTracking`, `stopBackgroundLocation`, `stopLegacyUserTracking` |
| `src/features/location/tasks/trackingModes.ts` | Mode persisté `delivery` / `normal` (= pas de course), réglages `deliveryTrackingOptions()` |
| `src/features/location/services/deliveryLocationPermission.ts` | `confirmDeliveryLocation()` : au tap « Lancer », écran de partage puis popup(s) système (iOS et Android) |
| `src/features/location/hooks/useCurrentPlaceLabel.ts` | Libellé « Quartier, Arrondissement » de la pilule du header home via Nominatim (OSM : `neighbourhood`/`suburb` + `city_district`), repli géocodeur du téléphone ; seulement si l'utilisateur est à Banganté (zone desservie), sinon « Banganté, Cameroun » en dur (idem sans permission ou en échec) ; flag `SHOW_PLACE_OUTSIDE_SERVICE_AREA = true` (OTA) : lieu réel partout |
| `src/features/location/hooks/useDeliveryTrackingSync.ts` | Livreur : mode livraison tant qu'une commande est `delivering` (monté par `DriverContext`) |
| `src/features/location/components/LocationDisclosureModal.tsx` | Écran de divulgation avant une popup de localisation (Android, Google Play ; iOS : seulement au « Lancer » d'une course, sans « Non merci »), `<Modal>` monté dans `app/_layout.tsx` |
| `src/features/location/services/locationPermission.ts` | `requestForegroundLocation(purpose, { disclosed })` : seul point de demande « Pendant l'utilisation », précédée de l'écran de divulgation (sauf `disclosed` : l'étape Localisation de l'onboarding EST la divulgation) ; `onForegroundLocationStatus` prévient après chaque demande ; `getForegroundLocationMode()` (`ask` / `settings` / null) et `refreshForegroundLocation()` (retour des réglages) pour l'onboarding |
| `src/features/location/config.ts` | Flags OTA : `SHOW_LOCATION_BANNER` (bandeau du home), `SHOW_PLACE_OUTSIDE_SERVICE_AREA` (lieu réel dans la pilule même hors de Banganté) |
| `src/features/location/hooks/useLocationAccess.ts` | Statut pour le bandeau du home : `state` (`checking` / `granted` / `blocked`), `enable()` (redemande ou réglages) |
| `src/features/location/utils/buildLocationPayload.ts` | Position + géocodage inverse → payload (partagé premier plan / tâche) ; `buildDriverPositionPayload` (sans géocodage) |
| `src/features/location/services/userLocationService.ts` | `POST /user/location` + types |
| `src/features/location/services/driverLocationService.ts` | `POST /driver/location` (livreur en course) → `{ activeDeliveries }` |
| `index.js` | Point d'entrée : importe la tâche **avant** `expo-router/entry` |
| `app/_layout.tsx` | Appelle `capture("login")` **après** le setup notifications |
| `src/features/onboarding/components/steps/LocationStep.tsx` | À chaque ouverture tant que « Pendant l'utilisation » manque : divulgation + popup, ou « Ouvrir les réglages » si refusée définitivement ([onboarding.md](./onboarding.md)) |

## Quand

| Moment | `source` | Permission demandée ? | Limite |
|---|---|---|---|
| Ouverture de l'app (onboarding), tant que non accordée | — (envoi seulement si connecté, via `onForegroundLocationStatus`) | « Pendant l'utilisation » (étape Localisation, ou réglages du téléphone) | une fois par ouverture |
| Connexion (chaque nouvel uid de la session, y compris au lancement déjà connecté) | `login` | **Aucune** (envoi si accordée). **Jamais « Toujours »** | aucune |
| Retour au premier plan | `foreground` | non | 30 min depuis le dernier envoi réussi |
| Livreur en course (mode livraison), tâche arrière-plan | — (`POST /driver/location`) + historique `background` / `foreground` | Au tap « Lancer » (`confirmDeliveryLocation`) : écran de partage puis « Pendant l'utilisation » si jamais tranchée, puis « Toujours » (iOS, une fois) | ~10 s et 15 m, envoi toutes les 8 s au plus ; historique 15 min |

- **Ordre des popups** (onboarding, à chaque ouverture s'il en manque) :
  conditions → notifications → localisation « Pendant l'utilisation ». Jamais
  deux popups en même temps ; la connexion ne fait que synchroniser.
- **Plus de suivi continu d'un utilisateur ordinaire** (l'ancien mode
  `normal` « Toujours » iOS, retiré le 19/12/2026) : sa position n'est envoyée
  qu'app ouverte. Un suivi lancé par une ancienne version est arrêté à la
  connexion (`stopLegacyUserTracking`) et par la tâche elle-même.
- Refus : jamais redemandé automatiquement (clé `user_location_fg_asked`) ;
  l'utilisateur peut l'activer via le bandeau du home ou les réglages.
- Silencieux : ni loader ni toast ; un échec (GPS, hors ligne) est ignoré.
- **Bandeau du home sans localisation** (`useLocationAccess` +
  `HomeLocationBanner`, flag `SHOW_LOCATION_BANNER`, connecté ou invité, hors
  web) : permission « Pendant
  l'utilisation » non accordée → bandeau sous l'en-tête, au-dessus des
  boutiques. Le home n'est **jamais bloqué** (Apple 5.1.1 : l'app doit rester
  utilisable sans). « Activer » relance la demande (divulgation Android puis
  popup système) ; refusée définitivement, « Réglages ». Statut relu au retour
  au premier plan et après toute demande ; accordée, la position est envoyée
  tout de suite (`capture("foreground", true)`) et la pilule du header relue.
- **Déconnexion** (connecté → non connecté) : suivi arrêté. La tâche s'arrête
  aussi d'elle-même si elle ne trouve plus d'utilisateur Firebase.

## Tâche arrière-plan (livreur en course seulement)

- **Point d'entrée `index.js`** : Android lance la tâche sans monter
  l'interface ; définie dans un écran d'expo-router, elle ne serait jamais
  chargée.
- **Jeton** : la tâche peut tourner sans `setupHttp` ; elle attend
  `auth.authStateReady()` (session restaurée depuis AsyncStorage) et passe son
  propre Bearer à `userLocationService.send(payload, idToken)`.
- **Mode `normal`** (pas de course) : la tâche n'a plus rien à faire ; si elle
  tourne encore (ancienne version), elle s'arrête à la première position.
- **iOS** : `pausesUpdatesAutomatically: false` — une pause iOS ne reprend
  qu'au retour de l'app au premier plan.
- **Expo Go / web** : non disponible (`backgroundLocationSupported`), seule la
  capture au premier plan tourne.

## Mode livraison (livreur en course)

Une seule tâche arrière-plan, deux réglages (`trackingModes.ts`), mode persisté
(`location_tracking_mode`) car la tâche tourne sans interface.

- **Permission, au tap « Lancer »** (`DriverContext.updateStatus` →
  `confirmDeliveryLocation()`, AVANT l'appel API) : SEUL moment où le suivi
  GPS continu est demandé. S'il reste une popup à afficher, l'écran de partage
  (`LocationDisclosureModal`, purpose `delivery`) s'ouvre d'abord, **iOS et
  Android**, puis « Pendant l'utilisation » si l'OS peut encore la proposer,
  puis sur iOS « Toujours », une seule fois (`driver_location_always_asked`).
  iOS : un seul bouton « Continuer » (App Review 5.1.1(iv), le refus est dans
  la popup) ; Android : « Non merci » / « Continuer ». Tout déjà tranché :
  aucun écran. La course part quel que soit le choix.
- **Déclenchement** : `useDeliveryTrackingSync(orders, loaded)` dans
  `DriverContext` (aucune popup ici : relance de l'app en pleine course). « Lancer » (→ `delivering`) et « Terminer » (→ `delivered`)
  de `DriverOrderCard` passent par `updateStatus`, qui met `orders` à jour :
  ≥ 1 commande `delivering` → `startDeliveryTracking()`, aucune →
  `stopDeliveryTracking()`. Suit aussi les events socket et la relance de
  l'app en pleine course. Rien avant le premier chargement (`loaded`) : une
  liste vide au démarrage couperait un suivi en cours.
- **Réglages** : `Accuracy.High`, 10 s / 15 m. Android : **service de premier
  plan** (notification « Livraison en cours »), démarré app ouverte (l'OS
  l'interdit sinon) ; iOS : indicateur bleu. Les deux suffisent avec
  « Pendant l'utilisation » — « Toujours » n'est pas exigé du livreur.
- **Envoi** : `POST /driver/location` (`buildDriverPositionPayload`, sans
  géocodage), au plus toutes les 8 s ; la position utilisateur continue en
  parallèle à son rythme (15 min). Réponse `activeDeliveries: 0` (courses
  closes ailleurs) → la tâche sort d'elle-même du mode livraison.
- **Sortie** : arrêt de la tâche (mode `normal`). La déconnexion arrête tout.
- **Refus** de la localisation au « Lancer » : alerte unique (le client ne
  pourra pas suivre la course) ; la commande passe quand même en livraison.
- Backend : `BACKEND/architecture/geolocation.md`. Côté client : onglet
  « Suivi » ([orders-client.md](./orders-client.md)).

## Données envoyées

Coordonnées (`Accuracy.Balanced`), altitude, vitesse, cap + résultat de
`Location.reverseGeocodeAsync` (géocodeur du téléphone, sans clé d'API) : ville,
`subregion` (département), `region`, `district` (quartier), rue, numéro, nom du
lieu, adresse complète (Android), code postal, pays, fuseau (iOS). Les mesures
invalides (−1 d'iOS) sont omises, les textes bornés aux longueurs du backend.
Géocodage raté → coordonnées seules.

## Permissions (app.json → plugin `expo-location`)

- « Pendant l'utilisation » : suivi des livraisons + restaurants de la ville et
  leurs offres.
- « Toujours » (**iOS seulement**) : demandée au livreur au « Lancer » d'une
  course ; texte d'usage = suivi en temps réel pendant les livraisons qu'il
  effectue (mis à jour le 19/12/2026, pris en compte à la prochaine build).
- iOS : `UIBackgroundModes` `location` (et `fetch`, ajouté par
  `expo-task-manager`). Android : **pas** d'`ACCESS_BACKGROUND_LOCATION`
  (`isAndroidBackgroundLocationEnabled: false` + `blockedPermissions`), seulement
  `FOREGROUND_SERVICE(_LOCATION)` (`isAndroidForegroundServiceEnabled: true`,
  mode livraison : un service de premier plan démarré app ouverte n'exige que
  « Pendant l'utilisation »).
- ⚠️ Google Play (refus du 1er oct. 2026, version 1.1.2) : la localisation
  arrière-plan a été refusée (suivi client app fermée = ciblage / marketing,
  non admis) → retirée d'Android en 1.1.3. Seule la déclaration « Service de
  premier plan → Partage de position à l'initiative de l'utilisateur » reste.
  `getBackgroundPermissionsAsync` lève une exception sur Android sans la
  permission au manifeste : gardé par `userBackgroundSupported`.
- Tout changement exige une nouvelle build native (pas d'OTA).

## Écran de divulgation (Android, Google Play)

Google exige un écran de l'app **juste avant** toute popup système de
localisation : quelle donnée, pourquoi, avec qui, puis un choix explicite
(refus du 1er oct. 2026 : la popup partait seule sur le home).

- **Point d'entrée unique** : `requestForegroundLocation(purpose)`
  (`services/locationPermission.ts`). Jamais d'appel direct à
  `requestForegroundPermissionsAsync`. Déjà accordée ou refusée
  définitivement (`canAskAgain` faux) : aucun écran.
- **Écran** : `LocationDisclosureModal` (copie R16 de `LogoutModal`), un
  `<Modal>` monté une fois dans `app/_layout.tsx` : il passe au-dessus des
  sheets déjà ouvertes en `<Modal>` (adresse de livraison). « Non merci » ou
  retour = pas de popup système. iOS : pas d'écran (la popup affiche déjà le
  texte d'`app.json`).
- **Contextes** (`purpose`) : `nearby` (bandeau du home, coupé par
  `SHOW_LOCATION_BANNER`), `address`
  (`CheckoutLocationOverlay`, `GroupedLocationOverlay`), `shop`
  (`useShopPosition`), `delivery` (`confirmDeliveryLocation`, mentionne
  l'arrière-plan et la notification ; texte iOS propre, sans « Non merci »).
- **Onboarding** : l'étape Localisation est elle-même
  la divulgation (quelle donnée, pourquoi, avec qui) : popup directe
  (`disclosed: true`).

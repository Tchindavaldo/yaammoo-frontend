# Architecture — yaammoo (Frontend React Native / Expo)

Documentation d'architecture de l'app mobile (client + marchand).

> **Convention** : mettre à jour le fichier concerné dès qu'un composant/hook/feature est modifié.
> Pour la doc backend, voir [`BACKEND/architecture/`](../../BACKEND/architecture/README.md).

---

## Index

| Fichier | Feature |
|---|---|
| [structure.md](./structure.md) | Arborescence `app/`, `src/features/`, `src/components/`, `src/api/` |
| [http-versioning.md](./http-versioning.md) | Versioning d'app dans les requêtes HTTP (`x-app-version`, `setupHttp.ts`, headers globaux) |
| [tab-header.md](./tab-header.md) | En-têtes d'onglets uniformes (TabHeader, HeaderPill, DatePill, SectionSwitcher) |
| — (erreurs API) | `src/api/apiError.ts` : `apiErrorMessage(err)` = message affichable d'une erreur axios (message backend, erreurs de champs, code HTTP, réseau) ; `""` si inconnu, l'appelant garde son défaut |
| [blur-safe-area.md](./blur-safe-area.md) | Flou iOS seulement (AppBlurView, Android en fond blanc) + safe-area des bottom sheets |
| [auth.md](./auth.md) | Authentification client (Email/Password, Google/Apple Sign-In, AuthContext, **accès invité / AuthGate**) |
| [checkout.md](./checkout.md) | Bottom sheets de commande (home + panier) |
| [payment.md](./payment.md) | Intégration paiement MobileWallet (hook, overlay, socket, 2 points d'entrée) |
| [orders-client.md](./orders-client.md) | Commandes côté client (contexte, cartes, tri par rank, détail `OrderBottomSheet` et son onglet **Suivi** : carte du livreur + arrivée estimée) |
| [orders-merchant.md](./orders-merchant.md) | Gestion commandes côté marchand (panel, cartes, statuts) |
| [menu.md](./menu.md) | Gestion des menus côté marchand (panel, formulaire multi-étapes N prix, designs récap) + **boissons de la boutique** (`app/shop/drinks.tsx`) |
| [bonus.md](./bonus.md) | Bonus & récompenses client (bottom sheet, carrousel, registre évolutif, moteur d'éligibilité, claim, campagne `status_view` : flyer + preuve vidéo) |
| [driver.md](./driver.md) | Rôle driver — commandes déléguées (onglet, panel, carte, socket, contrat backend) |
| [staff.md](./staff.md) | Personnel boutique (Settings → Boutique → Personnel) — quotas, rôles et permissions, membres (création, fiche, suspension), livreurs et demandes |
| [notifications.md](./notifications.md) | Notifications côté client (context, setup hook, détail sheet, deep-linking) |
| [analytics.md](./analytics.md) | Statistiques d'usage envoyées au backend (sessions, écrans, scroll du home, boutiques vues, entonnoir, recherches, bannières) — `src/services/analytics/`, event natif `onVisibleShops` |
| [socket-events-client.md](./socket-events-client.md) | Socket client — connexion, rooms, **compte prouvé** (`prove_user`, à l'accueil), handlers |
| [merchant-broadcast.md](./merchant-broadcast.md) | Notifications boutique — envois à une audience (clients / ville / tous), quota du plan, semaine en barres, derniers envois, composeur, réception côté client |
| [user-location.md](./user-location.md) | Localisation de l'utilisateur — permission demandée par l'onboarding à chaque ouverture tant qu'elle manque, **écran de divulgation avant toute popup (Android, Google Play)**, bandeau du home coupé (`SHOW_LOCATION_BANNER`), envoi à chaque connexion et au retour au premier plan (`POST /user/location`) ; **suivi continu UNIQUEMENT pour le livreur en course** : permission au tap « Lancer » (écran de partage puis popup, « Toujours » sur iOS), `POST /driver/location`, service de premier plan Android |
| [support-merchant.md](./support-merchant.md) | Messages boutique — discussions clients reçues par le marchand (feature séparée, HTTP + socket) |
| [support.md](./support.md) | Contactez-nous — chat support client (écran plein écran, chips d'objet, historique, HTTP + socket) |
| [chat-envoi-instantane.md](./chat-envoi-instantane.md) | Règle commune à tous les chats : la bulle part au tap, file d'envoi, échec et renvoi (`src/services/chat/outgoingMessages.ts`) |
| [chat-livreur-client.md](./chat-livreur-client.md) | **Chat livreur ↔ client** (texte et notes vocales) : page `app/chat/[orderId].tsx`, store de conversation, non lus, notification touchée (`src/services/openPage.ts`) |
| [calls.md](./calls.md) | **Appels vocaux livreur ↔ client** (Agora, pendant la course) : module natif `modules/voice-call` (CallKit / service Android, écran d'appel), `src/features/calls`, onglet Contact, page `app/call/[orderId].tsx`, repli par téléphone, réglages Apple et Play Console |
| [boutique-delivery-zones.md](./boutique-delivery-zones.md) | Formulaire boutique (création/édition), zones périodiques/express, villes Cameroun |
| [home-banners.md](./home-banners.md) | Bannière pub du home — carrousel dynamique, images via `/fastfood/all`, fallback statique |
| [restaurants.md](./restaurants.md) | Home client — liste **paginée** des boutiques (curseur, recherche serveur), designs, préchargement images, **scroll figé en bas pendant le chargement**, **distance** de chaque boutique (`distanceKm`) ; **tabs catégorie** : données et liste native SÉPARÉES de « Tout » (`category/`, module `CategoryList`) ; **page de recherche** `app/search.tsx` (loupe du header, filtres par catégorie) |
| [home-scroll-pause.md](./home-scroll-pause.md) | ⚠️ **EN COURS** — micro-pause au scroll du home : mesures, sonde `[ROW]`, `windowSize={15}` (fonctionne, OTA) et tentative FlashList (non résolue) |
| — (profil, header) | Pastille comptes `AccountSwitcherPill` à droite de `SettingsHeaderProfile` → `AccountSheet` (comptes, ajouter, déconnexion). Liste via `useAccounts` (compte courant seul tant que le multi-compte n'est pas stocké) |
| [profile-name-sheet.md](./profile-name-sheet.md) | Sheet « nom / prénom manquant » — home à l'arrivée + garde `requireName` avant toute commande (home, panier), voile, clavier |
| [onboarding.md](./onboarding.md) | **À chaque ouverture** : notifications, localisation puis conditions (visiteur, texte chargé dès la 1re étape) non accordées reviennent en étapes plein écran par-dessus l'app (popup après chaque explication, « Ouvrir les réglages » si refusée définitivement, pas de « Plus tard » sur iOS avant une popup) ; jamais de popup à la connexion, qui synchronise ; titre de l'accueil traduit |
| [legal.md](./legal.md) | Conditions d'utilisation et confidentialité : écran d'acceptation bloquant, lecture depuis le menu compte du Profil |
| [i18n.md](./i18n.md) | Langues Français / English — i18next, clés = textes français, `t()`, `en.json` / `fr.json`, sheet Settings → Langue, langue du téléphone par défaut, changement à chaud sans recharger (`useLanguage()`) |
| [settings-grille.md](./settings-grille.md) | Écran Settings — grille de tuiles par section (SettingGrid / SettingGridItem / SettingGridSwitch), teintes, sections, sous-pages (useSettingsSubScreens), modals suppression / déconnexion |

---

## URLs App Store Connect

| Champ | URL |
|---|---|
| Support URL | `https://yaammoo.rauval.com/support` |
| Marketing URL | `https://yaammoo.rauval.com` |
| Privacy Policy URL (App Privacy) | `https://yaammoo.rauval.com/privacy` |
| Accessibility URL (optionnel) | `https://yaammoo.rauval.com/accessibility` |

---

## Stack frontend

- **Framework** : Expo SDK 57 (React Native 0.86, React 19.2, New Architecture seule) + Expo Router 57
  - Expo Router n'embarque plus React Navigation : importer depuis `expo-router/react-navigation` / `expo-router/js-tabs`, jamais `@react-navigation/*`
  - `StyleSheet.absoluteFillObject` n'existe plus (RN 0.86) : `StyleSheet.absoluteFill`
  - Audio : `expo-audio` (`expo-av` retiré du SDK) — hooks `useVoiceNoteRecorder` / `useVoiceNotePlayer` (`src/services/audio/useVoiceNote.ts`)
  - Villes de livraison (création / édition de boutique) : `GET /cities` (communes du Cameroun, table backend), cache de session et repli sur la liste fixe `create-boutique/constants.ts`, recherche sans accents (`src/services/cities/deliveryCities.ts`)
  - `ios/` régénéré par `expo prebuild` (vidé par défaut) : les retouches Xcode Cloud vivent dans `plugins/withXcodeCloud.js`
- **State** : Contexts React (Auth, Order, Notification, Socket)
- **Storage** : AsyncStorage
- **Push** : `expo-notifications` seul (jeton natif FCM / APNs, jeton Expo en Expo Go)
- **Socket** : socket.io-client
- **HTTP** : axios (`Config.apiUrl`)
- **UI** : composants custom + Ionicons
- **Crash reporting** : `@sentry/react-native` — init dans `src/services/sentry.ts`, activé dès que `Config.sentryDsn` est rempli (no-op sinon, désactivé en dev)

## Structure racine

```
yaammoo/
├── app/                      # Expo Router (file-based routing)
│   ├── _layout.tsx           # Racine : AuthProvider, OrderProvider, NotificationProvider, MerchantProvider, FastFoodProvider
│   ├── (auth)/               # Pages login/register/phone
│   ├── (tabs)/               # Tabs principales (home, boutique, cart, notifications, profile)
│   ├── shop/                 # Pages entieres Settings → Boutique, sans navbar (orders, edit, menu, messages, notifications, wallet)
│   └── modal.tsx
│
├── src/
│   ├── features/             # Features isolées
│   │   ├── auth/             # login, google auth, AuthContext
│   │   ├── checkout/         # Bottom sheets commande
│   │   ├── notifications/    # Context + hooks + components
│   │   ├── orders/           # OrderContext + cartes
│   │   ├── merchant/         # Panel marchand (boutique, commandes, menu) + components/menu-form/ (formulaire menu) + components/drinks/ (boissons boutique) + components/recap-designs/
│   │   └── menu/ restaurants/ profile/ payment/
│   ├── api/                  # config.ts (apiUrl, Firebase, Google Client IDs) + version.ts + setupHttp.ts (headers globaux x-app-version)
│   ├── theme/                # ds.ts = design system (SOURCE UNIQUE des couleurs : DS.accent, accentAlpha(a), surfaces, palette Personnel…) ; Theme.colors (primary = DS.accent), typography ; fonts.ts = police globale changeable par OTA (`FONT_THEME` : jakarta, manrope, figtree, dmsans, system) ; appFont.tsx = remplace `Text`/`TextInput` de RN pour poser la police selon `fontWeight` (hors styles a `fontFamily` explicite), chargee sous le splash dans `app/_layout.tsx` ; la liste native iOS la recoit via la prop `fonts`
│   ├── types/                # Types TS partagés (Commande, Menu, Livraison…)
│   ├── components/           # Composants partagés (Toast, AppBlurView…) + molecules/ (TabHeader, HeaderPill, DatePill, SectionSwitcher)
│   └── services/             # socket.ts (singleton socketService) + useSocketEvents.ts + sentry.ts (crash reporting)
│
├── modules/                  # Modules Expo locaux (autolinking) : home-list/ = liste native du home, iOS (UICollectionView) et Android (RecyclerView), + module `CategoryList` (tabs catégorie, dossiers `category/`) (voir restaurants.md) ; bonus-pager/ = carrousel natif iOS de la sheet Bonus (voir bonus.md) ; notification-style/ = notifications Android d'une boutique en conversation, logo en avatar (voir notifications.md) ; voice-call/ = appels vocaux livreur ↔ client, écran d'appel natif iOS et Android (voir calls.md)
├── assets/                   # Images, fonts
├── architecture/             # Ce dossier
└── app.json, package.json
```

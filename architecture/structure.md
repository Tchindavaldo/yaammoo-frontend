# Structure globale — yaammoo/src & app/

## Point d'entrée

`index.js` (`package.json` → `main`) importe la tâche de localisation
arrière-plan **puis** `expo-router/entry` : Android exécute la tâche sans monter
l'interface, elle doit donc être définie au chargement du bundle.

## plugins/ — config plugins Expo (appliqués à chaque `expo prebuild`)

```
plugins/
├── withXcodeCloud.js                    # Podfile, ci_scripts, versions (Xcode Cloud)
├── withModularHeadersFix.js
├── withNotificationServiceExtension.js  # Cible iOS NotificationService (image des push, logo de boutique en avatar)
└── notification-service/                # SOURCES de l'extension, copiées dans ios/NotificationService/
    ├── NotificationService.swift
    └── NotificationService-Info.plist
```

## modules/notification-style/ — module Expo local, Android seul

Notifications d'une boutique en conversation (logo en avatar, pastille de
l'app). Détail : [notifications.md](./notifications.md).

```
modules/notification-style/
├── expo-module.config.json              # platforms: android (autolinking, pas de JS)
└── android/
    ├── build.gradle
    └── src/main/
        ├── AndroidManifest.xml          # Récepteur NOTIFICATION_EVENT prioritaire + FileProvider
        ├── res/xml/notification_style_paths.xml
        └── java/com/rauval/yaammoo/notificationstyle/
            ├── ConversationNotificationsService.kt  # NotificationsService d'Expo + PresentationDelegate
            ├── ConversationStyle.kt                 # MessagingStyle + raccourci de conversation
            └── NotificationImages.kt                # Téléchargement, avatar rond, photo partagée
```

## modules/voice-call/ — module Expo local, iOS et Android

Appels vocaux livreur <-> client : sonnerie, écran d'appel, son (Agora) et
échanges avec le serveur, même app fermée. Détail, fichier par fichier :
[calls.md](./calls.md).

```
modules/voice-call/
├── index.ts                             # Contrat JS (`VoiceCall`, null sur le web et les anciennes builds)
├── expo-module.config.json
├── sounds/ringback.py                   # Fabrique la tonalité d'attente (5 choix)
├── ios/                                 # CallKit + PushKit, écran SwiftUI, Sounds/, Images/, VoiceCall.podspec
└── android/                             # Service de premier plan, notification d'appel, écran, res/raw (tonalité)
```

## app/ — Expo Router

```
app/
├── _layout.tsx              # Root — monte tous les providers dans cet ordre :
│                            #   voir « Ordre des providers » plus bas
│                            #   (le socket n'est PAS un provider : singleton src/services/socket.ts)
│
├── (auth)/                  # Stack non authentifié
│   ├── index.tsx            # Login (email/password + Google)
│   ├── register.tsx         # Inscription
│   └── phone.tsx            # Login WhatsApp / téléphone
│
├── account/                 # Pages entieres de Settings (hors Boutique), sans navbar : wallet, support,
│                            #   driver-apply, driver-orders, driver-applications (ShopPageFrame + router.back)
├── chat/[orderId].tsx       # Discussion livreur <-> client (page entiere, architecture/chat-livreur-client.md)
├── call/[orderId].tsx       # Page d'appel livreur <-> client : lien WhatsApp, « Appel manqué » (architecture/calls.md)
├── (tabs)/                  # Tabs authentifiées
│   ├── _layout.tsx
│   ├── index.tsx            # Home (liste restaurants, feed)
│   ├── orders.tsx           # Onglet « Commandes » : suivi des commandes du client (CartStatusPanel, ?section=)
│   ├── boutique.tsx         # Commandes marchand — sans onglet (href null), ouvert via Profil → Boutique → Commandes / Créer ma boutique
│   ├── cart.tsx             # Panier seul (mono-section) ; portefeuille → Settings « Mes activités »
│   ├── notifications.tsx    # Liste notifs + DetailSheet
│   ├── settings.tsx         # Paramètres (grille de sections) — cf. settings-grille.md
│   └── profile.tsx
│
└── modal.tsx
```

## src/features/ — feature-first

```
src/features/
├── auth/
│   ├── context/
│   │   ├── AuthContext.tsx              # user state + AsyncStorage
│   │   └── AuthGateContext.tsx          # requireAuth() + sheet d'auth en overlay
│   ├── constants.ts                     # AUTH_SHEET_HEIGHT (partage sheet <-> capsule)
│   ├── services/
│   │   ├── authService.ts               # GET /user/:uid
│   │   ├── googleAuthService.ts         # Flow Google Sign-In complet
│   │   ├── appleAuthService.ts          # Flow Sign in with Apple
│   │   ├── whatsappAuthService.ts       # POST /auth/phone/request + /verify
│   │   └── userFirestore.ts             # CRUD /user (GET/POST/PUT)
│   ├── components/
│   │   ├── AuthSheetContent.tsx         # Aiguillage boutons sociaux / email / WhatsApp
│   │   ├── EmailAuthStep.tsx            # Login + inscription email
│   │   ├── WhatsAppAuthStep.tsx         # Numero -> code
│   │   ├── AuthFieldCapsule.tsx         # Capsule de saisie au-dessus du clavier custom
│   │   ├── NumericKeypad.tsx / TextKeyboard.tsx  # Claviers custom (pas de TextInput natif)
│   │   └── AuthProviderIcons.tsx / GuestGate.tsx
│   └── hooks/
│
├── checkout/
│   ├── hooks/useCheckout.ts             # État commande, prix, validation, verdict paiement
│   ├── services/verifyBonusCode.ts      # POST /bonus/verify — vérif code bonus (lecture seule)
│   ├── utils/cartDeliveryTotal.ts       # Total panier + mutualisation frais de livraison
│   ├── utils/menuPrices.ts              # N prix d'un plat (menuPriceOptions / menuPriceAt / menuPriceDescription)
│   ├── utils/checkoutPrices.ts          # Montants du checkout home (computeCheckoutPrices)
│   └── components/                      # BottomSheets (home, cart) + overlays paiement
│       ├── CheckoutSheet / CartCheckoutSheet
│       ├── CheckoutPaymentOverlay       # Capsule BAS (saisie n° + étapes paiement)
│       ├── CheckoutPaymentTopOverlay    # Panel HAUT (récap commande + choix réseau)
│       └── AnimatedBorderGlow           # Bordure lumineuse animée (attente paiement)
│
├── notifications/
│   ├── context/NotificationContext.tsx
│   ├── hooks/
│   │   ├── useNotifications.ts          # Wrapper context
│   │   └── useNotificationSetup.ts      # Permissions + token + listeners + deep-link
│   ├── utils/notificationRouting.ts     # getNotificationRoute, getNotificationIcon
│   └── components/
│       ├── NotificationItem.tsx         # Ligne liste compacte
│       └── NotificationDetailSheet.tsx  # Modal détail
│
├── support/                             # Chat support CLIENT (Settings → Contactez-nous)
│   ├── components/                      # Sheet plein écran, vue chat, chips d'objet, bulle, composer
│   ├── hooks/                           # useSupportThreads, useSupportConversation, useKeyboardOffset
│   ├── services/supportService.ts       # HTTP /support
│   ├── data/support.constants.ts        # Topics, statuts, helpers de nom
│   └── types/support.types.ts           # Détail : architecture/support.md
│
├── chat/                                # Chat LIVREUR <-> CLIENT (texte + notes vocales)
│   ├── context/ChatContext.tsx          # Socket chatMessage, non lus par couple (useChatUnread)
│   ├── services/                        # chatService (HTTP /chat) · conversationStore (messages + file d'envoi) ·
│   │                                    #   openChat (discussion a l'ecran) · chatNotifications (notification touchee) ·
│   │                                    #   unreadWatch (non lus demandes seulement sur un ecran de commandes)
│   ├── hooks/                           # useConversation · useReadChatNotification · useChatRecorder · useChatPlayer ·
│   │                                    #   useKeyboardOverlap
│   └── components/                      # ChatScreen, en-tête (bouton d'appel), liste, bulles, notes vocales, composer
│                                        #   Détail : architecture/chat-livreur-client.md
│
├── calls/                               # Appels vocaux LIVREUR <-> CLIENT (l'écran d'appel est natif : modules/voice-call)
│   ├── context/CallContext.tsx          # CallProvider : règle le module, relaie le socket (useCalls)
│   ├── hooks/                           # useOrderCall (bouton « Appeler ») · useKnownOrder · useDriverName · useOnCallStart
│   ├── services/                        # startCall · callService (HTTP /call) · callDevice (enregistrement du téléphone, une fois)
│   │                                    #   · callLabels (textes du natif) · callPage (lien, push)
│   ├── utils/orderContact.ts            # Qui peut écrire / appeler, selon la commande (mêmes règles que le serveur)
│   └── components/                      # CallPage (app/call/[orderId]) · CallBar (rappel de l'appel en cours)
│                                        #   Détail : architecture/calls.md
│
├── orders/
│   ├── context/OrderContext.tsx         # orders[] + buyOrders + fetchOrders + updateLocalOrder
│   ├── utils/sanitizeOrder.ts           # Sanitization stricte d'une commande (envoi /order, /transaction)
│   ├── hooks/useOrderTracking.ts        # Onglet « Suivi » : position du livreur (HTTP + socket)
│   └── components/
│       ├── OrderCard.tsx                # Carte client
│       ├── CartStatusPanel.tsx          # Suivi commandes autonome (statut/date/groupes/détail) — onglet Commandes
│       ├── OrderBottomSheet.tsx         # Détail d'une commande : OrderSheetHeader / OrderSheetTabBar
│       │                                #   + onglets OrderLivraisonTab, OrderContactTab, OrderCommandesTab, OrderTrackingTab…
│       └── ...                          # Détail : architecture/orders-client.md
│
├── merchant/                            # Détail complet : architecture/orders-merchant.md
│   ├── context/                         # MerchantContext + MerchantWalletContext
│   ├── hooks/                           # useMerchant · useWithdraw · useBroadcast
│   ├── services/                        # merchantService · withdrawService · walletNetwork · merchantSupportService · broadcastService
│   ├── utils/broadcastQuota.ts          # Quota / semaine / dates des notifications boutique
│   ├── utils/orderGroupKey.ts           # Clé de groupage d'une cmd (client + date + créneau/zone)
│   ├── components/                      # OrderManagePanel, MerchantOrderCard, bottom sheet + ses tabs
│   │                                    #   (Livraison / Commande / Montant), gestion menus, portefeuille
│   ├── components/menu-form/            # Modules du formulaire plat (N prix, extras, photos, stock, modal)
│   ├── components/drinks/               # Boissons de la BOUTIQUE (Settings → Boutique → Boissons,
│   │                                    #   route app/shop/drinks.tsx). Détail : architecture/menu.md
│   ├── components/broadcast/            # Notifications envoyées aux clients (Settings → Boutique →
│   │                                    #   Notifications). Détail : architecture/merchant-broadcast.md
│   └── components/support/              # Chat MARCHAND (Settings → Boutique → Messages) —
│                                        #   feature séparée, aucun composant partagé avec support/
│                                        #   Détail : architecture/support-merchant.md
│
├── onboarding/                          # À chaque ouverture : autorisations non accordées (conditions, notifications, localisation)
│   ├── components/OnboardingGate.tsx    # posée par-dessus toute l'app (app/_layout.tsx)
│   ├── components/OnboardingFlow.tsx    # progression + transition entre étapes
│   ├── components/steps/                # LegalStep · NotificationsStep · LocationStep
│   ├── components/                      # Backdrop (copie de WelcomeDecor) · Hero · StepFrame · LegalReader
│   ├── hooks/                           # useOnboardingGate · usePermissionFromSettings · useLegalDocumentPreview
│   └── services/                        # onboardingStorage (ouverture + conditions locales) · onboardingSteps · legalDocumentPrefetch
│                                        #   Détail : architecture/onboarding.md
│
├── location/                            # Position de l'utilisateur (POST /user/location) + livreur en course
│   ├── hooks/useUserLocationSync.ts     # capture (connexion, premier plan), jamais de popup
│   ├── hooks/useCurrentPlaceLabel.ts    # « Quartier, Ville » pour la pilule du header home
│   ├── hooks/useDeliveryTrackingSync.ts # livreur : mode livraison tant qu'une cmd est `delivering`
│   ├── hooks/useLocationAccess.ts       # statut de la localisation pour le bandeau du home
│   ├── config.ts                        # flags OTA : bandeau du home, lieu réel dans la pilule hors Banganté
│   ├── tasks/backgroundLocationTask.ts  # tâche arrière-plan (importée par index.js), livreur en course seulement
│   ├── tasks/trackingModes.ts           # mode persisté + réglages du mode livraison
│   ├── components/LocationDisclosureModal.tsx # divulgation avant une popup de localisation (Android ; iOS au « Lancer ») (copie de LogoutModal)
│   ├── utils/buildLocationPayload.ts    # position + géocodage inverse → payload (+ payload livreur)
│   └── services/                        # userLocationService · driverLocationService (POST /driver/location)
│                                        #   · locationPermission (seule demande « Pendant l'utilisation »)
│                                        #   · deliveryLocationPermission (au « Lancer » : partage + « Toujours » iOS)
│                                        #   Détail : architecture/user-location.md
│
├── driver/                             # Rôle driver (commandes déléguées)
│   ├── context/DriverContext.tsx       # orders déléguées + updateStatus + upsert socket
│   ├── hooks/useDriver.ts
│   ├── services/driverService.ts       # GET /order/driver/:id · PUT /order (avec driverId)
│   └── components/                      # DriverOrderPanel (clone "Terminées") + DriverOrderCard + sa fiche
│                                        #   DriverOrderBottomSheet (onglet Contact : DriverContactTab)
│
├── staff/                              # Personnel boutique (Settings → Boutique → Personnel)
│   ├── hooks/                          # useStaff (membres/rôles) · useStaffDrivers (livreurs + demandes)
│   │                                   #   · useStaffPendingCount (tuile Settings)
│   ├── services/staffService.ts        # HTTP /staff + STAFF_FREE_PLAN (quotas affichés)
│   ├── utils/                          # staffPermissions (catalogue) · staffFormat (téléphone, noms)
│   ├── types/staff.types.ts
│   └── components/                      # StaffManageModal + cartes, onglets, feuilles
│                                        #   Détail : architecture/staff.md
│
├── payment/
│   ├── constants/reviewPayment.ts        # REVIEW_STEP_MS — durée d'une étape simulée en review
│   ├── hooks/useCartPayment.ts          # Paiement global panier (isolé de useCheckout)
│   ├── hooks/useGroupedDeliveryData.ts  # GET /fastfood/:id (créneaux, offre) + cache anti-flash
│   └── components/
│       ├── CartPaymentSheet.tsx          # Bottom sheet paiement panier (panier à une seule course)
│       ├── CartPaymentBody.tsx           # Corps du paiement (modes + récap + réseau) — partagé
│       ├── CartPaymentSheet.styles.ts    # Palette + styles + SHEET_HEIGHT commun aux sheets
│       ├── CartPaymentOverlay.tsx        # Capsule paiement (saisie + étapes) — utilisée par les sheets
│       ├── CartGroupedDeliverySheet.tsx  # Parcours groupé : groupage + livraison + paiement (3 calques)
│       ├── CartGroupedDeliverySheet.styles.ts # Styles des 3 calques
│       ├── CartGroupingStep.tsx          # Calque 1 : choix du groupage (écran 02 du design)
│       ├── GroupedDeliveryTab.tsx        # Calque 2 : section livraison dédiée (copie de DeliveryTab)
│       ├── CartGroupedDeliveryOverlays.tsx # Les 5 overlays du calque 2, pilotés par un état unique
│       ├── overlays/                     # Copies dédiées des overlays checkout (R16), hauteur 471
│       │   ├── Grouped{Location,Contact,Period,Express,VoiceNote}Overlay.tsx
│       │   └── GroupedValidateRow.tsx    # Ligne de validation + code bonus (copie de DeliveryValidateRow)
│       ├── CartPaymentVariants.tsx       # Variantes de comparaison (plus branchées)
│       └── CartPaymentTopCard.tsx        # Ancienne card du haut (plus branchée)

├── wallet/
│   └── components/
│       ├── WalletPanel.tsx              # Liste transactions + solde (user)
│       └── UserWalletModal.tsx          # Modal plein écran « Portefeuille » (Settings → Mes activités ; caché en review)
│
├── bonus/                               # Bonus & récompenses client — cf. bonus.md
│   ├── context/BonusContext.tsx         # BonusProvider + useBonusContext (consommé par useSocketEvents)
│   ├── config/bonusRegistry.tsx         # Descripteur (icône/couleur/label) par type + fallback
│   ├── hooks/                           # useBonus · useBonusEligibility · useBonusStatus · useOrderPeriodStats
│   └── components/
│       ├── UserBonusSheet.tsx           # Bottom sheet « Bonus et parrainage » (Settings)
│       ├── BonusCarousel.tsx            # Carrousel des cartes bonus
│       └── ...                          # BonusCard, BonusClaimRow, BonusPagerInfo, BonusGalleryCard…
│
├── profile/                             # Écran Settings — cf. settings-grille.md
│   ├── hooks/
│   │   ├── useProfileNameSheet.ts       # ProfileNameProvider + requireName() — cf. profile-name-sheet.md
│   │   ├── useSettingsSubScreens.ts     # Visibilité des sous-pages Settings + deep-link + resets
│   │   ├── useNotificationSwitch.ts     # Switch Notifications (permission OS + token synced)
│   │   └── useSettingsTabBarStyle.ts    # Ombre de la tab bar pendant la sheet Bonus
│   ├── utils/missingName.ts             # Détection prénom / nom manquant
│   └── components/
│       ├── ProfileNameSheet.tsx         # Carte « nom / prénom manquant » (home + avant commande)
│       ├── SettingGrid.tsx              # Grille d'une section (colonnes déduites du nb d'items)
│       ├── SettingGridItem.tsx          # Tuile pressable (icône + libellé + hint)
│       ├── SettingGridSwitch.tsx        # Tuile portant un Switch (mode inline pleine largeur)
│       ├── SettingsProfileCard.tsx      # En-tête fixe flouté de Settings (avatar, nom, contact)
│       ├── DeleteAccountModal.tsx       # Modal « Supprimer mon compte »
│       └── LogoutModal.tsx              # Modal de confirmation de déconnexion
│
├── restaurants/                         # Home client — détail : architecture/restaurants.md
│   ├── context/FastFoodContext.tsx      # Provider du home : assemble les hooks useFastFood*
│   ├── hooks/useFastFood*.ts            # Découpe du contexte : Pagination, Fetch, SocketUpdates, HomeSettings
│   ├── hooks/useHome*.ts(x)             # Écran home découpé : scroll, données, rendu des cellules,
│   │                                    #   commande, sonde [HB] ; + usePageRevealLock (verrou de page)
│   ├── hooks/useToutLoader.ts           # « Tout » pendant une requête : loader, squelettes seulement si ≥ 1 boutique
│   ├── utils/normalizeFastFood.ts       # Normalisation boutique / menu (HTTP + socket)
│   ├── utils/homeListConfig.ts          # Constantes mesurées de la liste du home
│   ├── utils/homeClientSettings.ts      # Taille de page / préchargement venus du serveur (`settings_client`)
│   ├── category/                        # Tabs catégorie : useCategoryFeed, grille, NativeCategoryList (liste native à part)
│   └── components/home/                 # HomeHeader, HomeFullScreenStates, HomeLocationBanner, HomeFlashList (repli « Tout »), homeScreenStyles
│
└── menu/
```

> Le socket n'est pas une feature avec Context/Provider : c'est un singleton
> `src/services/socket.ts` (`socketService`) + le hook `src/services/useSocketEvents.ts`.

## src/ (hors features)

```
src/
├── api/
│   └── config.ts                # Config.apiUrl, Firebase config, Google Client IDs
├── components/                  # Partagés (Toast, Loader, Button…)
│   └── molecules/               # Briques d'UI réutilisables des en-têtes d'onglets
│       ├── TabHeader.tsx        # En-tête uniforme (fond orange, safe-area, titre/sous-titre/élément droit)
│       ├── HeaderPill.tsx       # Pilule d'action dans l'en-tête (style "Tout marquer lu")
│       ├── DatePill.tsx         # Pilule de dates repliable (chips date + "+N", sélection)
│       └── SectionSwitcher.tsx  # FAB switch sections (animé) — plus utilisé par cart.tsx (panier mono-section)
├── theme/                       # Theme.colors, typography, spacing
│   ├── fonts.ts                 # Police globale OTA (`FONT_THEME`), noms PostScript par graisse
│   └── appFont.tsx              # Text/TextInput a police du theme + useAppFont (chargement)
├── types/                       # Commande, Menu, Livraison, User…
├── hooks/useOnlineAccount.ts    # Compte connecte UNE FOIS le splash leve et la session confirmee : tout travail de fond du compte l'attend
├── utils/afterPaint.ts          # Appel natif differe apres affichage du rendu React (flash des squelettes)
├── utils/formatDistance.ts      # « 850 m » / « 1,2 km » (home + suivi livraison)
└── services/
    ├── socket.ts               # Singleton socketService (socket.io-client, connexion, payment handler)
    ├── paymentLock.ts          # Verrou du paiement en cours : rouvre son sheet (cf. payment.md)
    ├── useSocketAccount.ts     # Compte de la connexion : preuve en arriere-plan, fermeture au changement de compte
    ├── socketProof.ts          # Preuve du compte (`prove_user`), exigee pour le chat et les appels en direct
    ├── useSocketEvents.ts      # Hook global : abonne aux events socket + dispatch vers contexts
    ├── socketHandlers/         # Handlers sortis de useSocketEvents (R4) : catalogEvents (menus, boutiques),
    │                           #   bonusWalletEvents (transactions, bonus, wallet), logEvent
    ├── socketTelemetry.ts      # Transitions socket → Sentry (voir socket-events-client.md)
    ├── openPage.ts             # Page demandee de l'exterieur (push touchee, lien d'appel) : attend les onglets si l'app etait fermee
    ├── networkProbe.ts         # Sonde Internet à 3 cibles (Cloudflare, puis Google et notre backend) : une réponse suffit, « hors ligne » exige l'échec de toutes. Web : no-cors
    ├── network.ts              # Connectivité réelle — lue par setupHttp. NetInfo ne tranche que la coupure matérielle, networkProbe le reste. Une requête échouée déclenche une sonde (jamais le bandeau à elle seule), une requête annulée est ignorée. Retour réseau → `useRefetchOnReconnect` (src/hooks) recharge commandes, notifications, marchand, livreur, wallets avec loader ; la home recharge si erreur ou liste vide
    ├── audio/useVoiceNote.ts   # Notes vocales sur expo-audio : useVoiceNoteRecorder / useVoiceNotePlayer
    ├── audio/callAudio.ts      # Le son appartient a l'appel en cours : a consulter avant de lire ou d'enregistrer (calls.md)
    ├── audio/uploadVoiceNote.ts # Envoi de la note vocale (/image/upload, folder=voiceNotes) -> URL publique mise dans delivery.voiceNoteUri
    │   (src/components/BlurTarget.tsx — BlurScope / BlurTarget, INERTES : Android ne floute plus, cf. blur-safe-area.md)
    ├── otaTelemetry.ts         # Suivi des mises à jour OTA → Sentry
    └── useOtaUpdates.ts        # Mises a jour OTA expo-updates (voir http-versioning.md)
                                #   Carte « Mise a jour telechargee / Application a jour » :
                                #   features/appVersion/components/OtaUpdateCard.tsx (montee a la
                                #   racine, comme OfflineBanner) + services/otaNotice.ts (signaux,
                                #   derniere update executee en AsyncStorage)
```

## ⚠️ Projet non-CNG : `app.json` n'est PAS la source de vérité native

`ios/` et `android/` existent dans le dépôt, donc EAS Build **ignore** les champs
`plugins`, `ios`, `android`, `orientation`, `icon`, `scheme` et
`userInterfaceStyle` d'`app.json` : les dossiers natifs font foi.

Conséquence pratique : une permission ajoutée dans `app.json > ios.infoPlist`
**n'atteindra jamais le build**. Il faut l'écrire dans `ios/yaammoo/Info.plist`.
On garde les deux alignés pour le jour où le projet repasserait en prebuild, mais
c'est le `.plist` qui compte. Vérifier avec `npx expo-doctor`, qui signale
l'écart.

## Ordre des providers (app/_layout.tsx)

```
AuthProvider
  └─ OrderProvider                  # reçoit events socket via useSocketEvents
       └─ NotificationProvider
            └─ ChatProvider                 # chat livreur <-> client : socket, non lus
                 └─ CallProvider            # appels livreur <-> client
                      └─ MerchantProvider
                           └─ DriverProvider          # commandes déléguées au driver
                                └─ MerchantWalletProvider
                                     └─ WalletProvider
                                          └─ FastFoodProvider
                                               └─ <AppContent/>   # Stack Expo Router
```

> Le socket est un singleton (`src/services/socket.ts`), initialisé hors de l'arbre
> de providers ; `useSocketEvents` (monté dans AppContent) abonne aux events et
> dispatch vers les contexts.

> **Gating de navigation** : `canEnterApp = versionChecked && (isSignedIn || guestBrowsing)`.
> Le splash n'attend plus le catalogue ; non connecté, l'écran d'accueil
> (`app/(auth)/index.tsx`) s'affiche à chaque lancement. Les guards
> `Stack.Protected` pilotent toute la bascule `(auth)`↔`(tabs)` (aucun
> `router.replace`). Détail dans [auth.md](./auth.md#navigation--gating-anti-page-blanche).

## Convention

- **feature-first** : chaque domaine a son dossier avec `context/`, `hooks/`, `components/`, `services/`, `utils/`.
- Les **contexts** sont toujours fournis au niveau `app/_layout.tsx`.
- Les **types globaux** (Commande, Menu…) vivent dans `src/types/`.
- Les **types locaux à une feature** vivent dans le dossier de la feature.

## src/i18n/ — langues

```
src/i18n/
├── index.ts            # i18next (init synchrone), t(), useLanguage(), setLanguage() (à chaud), dateLocale()
└── locales/
    ├── en.json         # traduction anglaise (clé = texte français)
    └── fr.json         # surcharges françaises
```

Détail : [i18n.md](./i18n.md).

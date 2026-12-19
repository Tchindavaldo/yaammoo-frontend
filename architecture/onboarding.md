# Onboarding — autorisations regroupées, à chaque ouverture

L'app regroupe TOUTES les demandes du démarrage dans des étapes plein écran :
conditions d'utilisation, notifications, localisation. Chaque étape explique
d'abord (quelle donnée, pourquoi, avec qui), puis son bouton ouvre la popup
système. **À chaque ouverture de l'app** (lancement à froid), toute
autorisation non accordée fait revenir son étape, connecté ou non : jamais de
rappel sur le home, jamais de popup à la connexion (elle ne fait que
**synchroniser** en base ce qui a été choisi).

Maquettes : canvas « Yaammoo — Design », page **Onboarding** (R25).

## Fichiers (`src/features/onboarding/`)

| Fichier | Rôle |
|---|---|
| `components/OnboardingGate.tsx` | Porte posée PAR-DESSUS toute l'app dans `app/_layout.tsx` (après le `<Stack>`) ; fond plein tant que la décision n'est pas prise, fondu vers l'app à la fin |
| `components/OnboardingFlow.tsx` | Barre de progression (« 1 sur 3 », masquée s'il n'y a qu'une étape), étape courante, transition (sortie à gauche en fondu, entrée par la droite). Illustration = 22 % de l'écran (160–230) : tout tient sans défiler sur 844 pt |
| `components/OnboardingBackdrop.tsx` | Fond : copie R16 de `WelcomeDecor` (dégradé chaud, halos, étoiles, dessins calés sur l'illustration) |
| `components/OnboardingHero.tsx` | Illustration : médaillon blanc + anneaux, pastille orange, deux cartes flottantes |
| `components/OnboardingStepFrame.tsx` | Gabarit d'étape (surtitre, titre, texte, carte d'infos, pied fixe : pilule noire de l'accueil + « Plus tard ») |
| `components/OnboardingLegalReader.tsx` | Lecture plein écran des conditions (copie R16 de `LegalReadSheet`, texte en prop) |
| `components/steps/LegalStep.tsx` · `NotificationsStep.tsx` · `LocationStep.tsx` | Les trois étapes (`mode` : `ask` ou `settings`) |
| `hooks/useOnboardingGate.ts` | `loading` / `active` / `done`, étapes, `finish()` ; une décision par ouverture |
| `hooks/usePermissionFromSettings.ts` | Mode `settings` : ouvre les réglages, relit la permission au retour dans l'app, passe à la suite si accordée |
| `hooks/useLegalDocumentPreview.ts` | Texte des conditions lu dans le préchargement, `retry` |
| `services/legalDocumentPrefetch.ts` | `GET /legal/current` (public). JAMAIS sous le splash (aucune requête de plus qu'avant) : lancé à l'affichage de la 1re étape, relancé s'il a échoué à chaque étape suivante, étape Conditions comprise (3 niveaux de rattrapage), et au retour du réseau (`onNetworkRestored`) |
| `services/onboardingSteps.ts` | `readDeviceOnboardingState()` (lu dès le démarrage) + `buildOnboardingSteps(device, signedIn)` |
| `services/onboardingStorage.ts` | Drapeau « déjà tranché pour cette ouverture » (mémoire) + version des conditions acceptée sur l'appareil (`onboarding_legal_version`) |

Services partagés : `notifications/services/notificationPermission.ts`
(`getNotificationPermissionMode`, `requestNotificationPermission`,
`refreshNotificationPermission`, `onNotificationPermissionGranted`),
`location/services/locationPermission.ts` (`getForegroundLocationMode`,
`requestForegroundLocation(…, { disclosed: true })`, `refreshForegroundLocation`),
`legal/services/pendingAcceptance.ts`.

## Quand

- La porte lit l'état de l'appareil dès son montage (en parallèle de la
  session), puis décide **une fois** quand l'auth est tranchée (`!loading`).
  Rien à demander : elle ne s'affiche pas. Sinon les étapes couvrent l'écran
  (accueil, ou home d'un compte connecté), puis s'effacent en fondu.
- Retour au premier plan, connexion, déconnexion : la porte ne revient pas.
  Elle ne revient qu'à la **prochaine ouverture** de l'app.

## Étapes (dans l'ordre)

Notifications, Localisation, puis **Conditions en dernier** : leur texte,
chargé dès la première étape, a le temps d'arriver pendant les deux autres. Aucune donnée n'est envoyée au backend
avant la connexion, donc avant l'acceptation. Pas de note sous les cartes
(retirée à la demande de doval, elle obligeait à défiler).

| Étape | Montrée si | Bouton | Synchro (compte connecté) |
|---|---|---|---|
| Notifications | permission non accordée | `ask` : `requestNotificationPermission()` ; `settings` : « Ouvrir les réglages » | `onNotificationPermissionGranted` → `app/_layout` : `setup({ prompt: false })` → `POST /user/push-token/add` ; à la connexion aussi |
| Localisation | « Pendant l'utilisation » non accordée | `ask` : `requestForegroundLocation("nearby", { disclosed: true })` (l'étape EST la divulgation Google Play) ; `settings` : « Ouvrir les réglages » | `onForegroundLocationStatus("granted")` → `useUserLocationSync` → `POST /user/location` ; à la connexion aussi |
| Conditions | visiteur NON connecté et aucune acceptation sur l'appareil | 2 cases, TOUJOURS affichées (indépendantes du texte) → `savePendingAcceptance(version)` + `onboarding_legal_version` ; texte absent : version `null` = celle en vigueur à la connexion. Carte du texte : « Lire » s'il est chargé, sinon bouton œil → loader à sa place → chargement puis ouverture | `LegalContext` : `applyPendingAcceptance` → `POST /legal/accept` à la connexion. Compte connecté : jamais cette étape, `LegalContext` gère |

Modes d'une étape d'autorisation :

- `ask` (l'OS peut encore afficher sa popup) : « Continuer » ouvre la popup.
  **iOS (App Review 5.1.1(iv))** : après le message, l'utilisateur doit
  toujours arriver à la popup, donc pas de « Plus tard » ; le refus se fait
  dans la popup. **Android** : « Plus tard » sous le bouton.
- `settings` (refusée définitivement : iOS après un refus, Android après deux,
  ou coupée dans les réglages) : titre « Activez les notifications » /
  « Activez la localisation », bouton « Ouvrir les réglages », « Plus tard »
  sur les deux plateformes (aucune popup ne suit). Au retour dans l'app, la
  permission est relue : accordée, l'étape passe d'elle-même à la suivante.

Autres règles :

- Conditions introuvables (hors connexion) : rechargées toutes seules au retour
  du réseau, ou à la demande par le bouton œil (échec : toast). L'acceptation
  reste possible : envoyée à la connexion pour la version en vigueur.
- L'acceptation en attente (`legal_pending_acceptance`) ne vaut que pour le
  **premier compte** connecté sur l'appareil, puis elle est effacée. Version
  plus récente publiée entre temps : rien n'est envoyé, l'écran d'acceptation
  de `LegalContext` prend le relais.
- Le bandeau localisation du home reste coupé (`SHOW_LOCATION_BANNER = false`) :
  le rappel, c'est l'étape à l'ouverture.

## Hors onboarding (demandés dans leur contexte)

- **Suivi GPS continu** (« Toujours » iOS, service de premier plan Android) :
  JAMAIS au démarrage ni à la connexion. Seulement au tap **« Lancer »** d'une
  course par le livreur (`confirmDeliveryLocation`, voir
  [user-location.md](./user-location.md) § Mode livraison).
- Caméra (scanner QR), micro (note vocale), photos (image de menu), Face ID
  (portefeuille) : à leur premier usage.
- Pas de suivi publicitaire (App Tracking Transparency) dans l'app.

## Accueil (`app/(auth)/index.tsx`)

Le titre « Vite commandé, vite livré ! » / « Quick Bites, Fast Delivery! »
passe par `t()` (clé `"Vite\ncommandé,\nvite livré !"`, retours à la ligne
compris). Le décor est dans `features/auth/components/WelcomeDecor.tsx` ; seul
le bonhomme est une image (`assets/images/delivery-rider.png`).

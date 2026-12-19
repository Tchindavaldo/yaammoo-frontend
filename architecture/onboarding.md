# Onboarding — autorisations regroupées avant la connexion

Au **premier lancement**, avant l'écran d'accueil (bonhomme sur le scooter),
l'app affiche des étapes qui regroupent TOUTES les demandes du démarrage :
conditions d'utilisation, notifications, localisation. Chaque étape explique
d'abord (quelle donnée, pourquoi, avec qui), puis « Continuer » ouvre la popup
système. Une fois connecté, l'app ne redemande rien : elle **synchronise** en
base ce qui a été choisi.

## Fichiers (`src/features/onboarding/`)

| Fichier | Rôle |
|---|---|
| `components/OnboardingGate.tsx` | Porte posée PAR-DESSUS l'accueil dans `app/(auth)/_layout.tsx` ; fond plein tant que la décision n'est pas prise, fondu vers l'accueil à la fin |
| `components/OnboardingFlow.tsx` | Barre de progression (« 1 sur 3 »), étape courante, transition (sortie à gauche en fondu, entrée par la droite) |
| `components/OnboardingBackdrop.tsx` | Fond : copie R16 de `WelcomeDecor` (dégradé chaud, halos, étoiles, dessins) |
| `components/OnboardingHero.tsx` | Illustration : médaillon blanc + anneaux, pastille orange, deux cartes flottantes |
| `components/OnboardingStepFrame.tsx` | Gabarit d'étape (surtitre, titre, texte, carte d'infos, pied fixe : pilule noire de l'accueil + « Plus tard ») |
| `components/OnboardingLegalReader.tsx` | Lecture plein écran des conditions (copie R16 de `LegalReadSheet`, texte en prop) |
| `components/steps/LegalStep.tsx` · `NotificationsStep.tsx` · `LocationStep.tsx` | Les trois étapes |
| `hooks/useOnboardingGate.ts` | `loading` / `active` / `done`, liste des étapes, `finish()` |
| `hooks/useLegalDocumentPreview.ts` | `GET /legal/current` (public) avant connexion, `retry` |
| `services/onboardingSteps.ts` | Étapes à montrer (une étape d'autorisation seulement si l'OS peut encore afficher sa popup) |
| `services/onboardingStorage.ts` | État de l'appareil (`onboarding_state`) + copie mémoire |

Services partagés utilisés : `notifications/services/notificationPermission.ts`
(seule demande de la permission notifications),
`location/services/locationPermission.ts` (`requestForegroundLocation(…, { disclosed: true })`,
`markNearbyLocationAsked`), `legal/services/pendingAcceptance.ts`.

## Quand

`onboarding_state` (AsyncStorage) :

| Valeur | Sens | Effet |
|---|---|---|
| absente | premier lancement, non connecté | étapes affichées avant l'accueil |
| `flow` | étapes parcourues | plus jamais affichées ; la connexion n'ouvre AUCUNE popup |
| `legacy` | déjà connecté quand la mise à jour est arrivée | jamais affichées ; la connexion garde l'ancien comportement (demande si jamais faite) |

La décision attend l'auth (`!loading`) : un compte connecté n'y passe jamais.
L'accueil lève le splash comme avant ; la porte le couvre déjà.

## Étapes (dans l'ordre)

| Étape | Montrée si | « Continuer » | Synchro après connexion |
|---|---|---|---|
| Conditions | toujours | 2 cases + texte chargé → `savePendingAcceptance(version)` | `LegalContext` : `applyPendingAcceptance` → `POST /legal/accept` avant d'afficher le statut (l'écran d'acceptation ne s'affiche pas) |
| Notifications | `status !== granted && canAskAgain` | `requestNotificationPermission()` (iOS : popup ; Android 13+ : `POST_NOTIFICATIONS`) | `useNotificationSetup().setup({ prompt: false })` : jeton → `POST /user/push-token/add` si accordée |
| Localisation | `status !== granted && canAskAgain` | `requestForegroundLocation("nearby", { disclosed: true })` : l'étape EST la divulgation Google Play, popup directe | `capture("login")` → `POST /user/location` si accordée |

- **iOS (App Review 5.1.1(iv))** : après un message, l'utilisateur doit
  toujours arriver à la popup système. Pas de « Plus tard » sur iOS ; le refus
  se fait dans la popup. **Android** : « Plus tard » sous le bouton.
- Conditions introuvables (hors connexion) : la carte propose « Réessayer »,
  le bouton devient « Continuer » sans rien enregistrer ; l'écran
  d'acceptation habituel s'affichera après la connexion.
- L'acceptation en attente ne vaut que pour le **premier compte** connecté
  sur l'appareil, puis elle est effacée. Version plus récente publiée entre
  temps : rien n'est envoyé, l'écran d'acceptation prend le relais.
- « Plus tard » sur la localisation pose `user_location_fg_asked` : la
  connexion ne la redemande pas ; le bandeau du home (`useLocationAccess`)
  permet de l'activer plus tard. Notifications : switch Settings.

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

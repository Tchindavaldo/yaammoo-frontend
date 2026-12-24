# Appels vocaux livreur ↔ client — Frontend

Appel d'app à app, par internet, entre le livreur désigné et le client d'une commande,
**pendant la course** (`delivering`). La voix passe par **Agora**. L'appel sonne et parle
même app fermée, téléphone verrouillé : écran, sonnerie, son et dialogue avec le serveur
vivent dans un **module natif** (`modules/voice-call`), sans attendre le JavaScript.

Contrat serveur (routes, états, sécurité, réglages, coût) :
[`BACKEND/architecture/calls.md`](../../BACKEND/architecture/calls.md). Discussion écrite et
notes vocales : [chat-livreur-client.md](./chat-livreur-client.md).

## Où l'on appelle

| Endroit | Fichier |
|---|---|
| Onglet **Contact** de la fiche commande du livreur | `driver/components/DriverContactTab.tsx` |
| Onglet **Contact** de la fiche commande du client | `orders/components/OrderContactTab.tsx` |
| En-tête de la discussion | `chat/components/ChatHeader.tsx` |
| Page d'appel (lien WhatsApp, « Appel manqué ») | `app/call/[orderId].tsx` → `calls/components/CallPage.tsx` |

Un seul hook pour les quatre : `useOrderCall(orderId)`. Règles d'affichage dans
`calls/utils/orderContact.ts`, **les mêmes que celles du serveur** :

- `canWriteAbout` : un livreur est désigné (`driverId` présent et ≠ boutique) et la commande est
  en route (`pending`, `processing`, `finished`, `delivering`) → onglet Contact. Il reste visible
  après la livraison tant qu'un message n'est pas lu.
- `canCallAbout` : même chose, mais en `delivering` seulement. Avant, la ligne « Appeler » est
  grisée (« Disponible pendant la livraison »).
- Appels coupés par le serveur, ou app sans le module (web, ancienne build) : la ligne
  « Appeler » disparaît, le message reste.

Pendant l'appel, l'app reste utilisable : `CallBar` (pastille verte « Appel en cours », sous
l'en-tête des pages) ramène à l'écran d'appel.

### Lien et « Appel manqué »

- **Lien** `https://yaammoo.rauval.com/shop/<boutique>?call=<commande>`, envoyé au livreur sur
  WhatsApp : `app/+native-intent.tsx` (`callOrderIdFromPath`) ouvre la page d'appel par-dessus le
  home, ou par-dessus la page en cours. L'adresse est celle d'une boutique, déjà associée à l'app.
- **Push `missed_call`** touchée : `openCallFromPush`, même page. L'appel manqué reste aussi dans la
  page Notifications, donc sur la cloche de l'accueil.
- **Rien ne part tout seul** : la page attend le bouton. Commande pas encore chargée : le bouton
  reste actif, le serveur dit si l'appel est permis.

## Déroulé sur le téléphone

`startCall(orderId)` : micro autorisé → notes vocales coupées (`releaseSound`) → `POST /call` →
`VoiceCall.startOutgoing(identifiants)`. À partir de là tout est natif. L'appelé est réveillé
par une push VoIP (iPhone) ou un message Firebase (Android) ; app Android ouverte, le socket
`callIncoming` fait relire `GET /call/incoming` (l'appel n'arrive jamais par le socket). App ouverte
pendant que ça sonne déjà : le serveur le signale dès que le téléphone a prouvé son compte
([socket-events-client.md](./socket-events-client.md)). **L'app ne demande rien à l'ouverture.**

### Ce que voit l'appelant

| Moment | Texte | Pastille | Son |
|---|---|---|---|
| Aucun signe de l'autre | « Appel en cours… » | — | silence |
| L'autre téléphone **sonne vraiment** (`remoteRinging`) | « Ça sonne… » | verte « En ligne » | tonalité d'attente |
| Rien après 15 s (`call_phone_fallback_seconds`) | « Client injoignable par internet » (ou « Livreur ») + bouton **« Appeler par téléphone »** | — | silence |
| Décroché, la voix s'ouvre | « Connexion… » | verte | — |
| Conversation | durée | verte, orange « Connexion faible » ou « Reconnexion… » | voix |
| Fin | raison (refusé, pas de réponse, perdu…) | — | — |

- **« Ça sonne » n'est jamais supposé** : le téléphone appelé le dit au serveur, et seulement s'il
  a pu afficher l'appel. L'iPhone attend l'accord de CallKit ; Android, une notification possible.
- **Appel par téléphone** : ouvre l'app Téléphone avec le **vrai numéro**, au tarif de l'opérateur.
  L'appel par internet continue d'essayer ; si l'autre se met à sonner, le bouton disparaît. Toucher
  le bouton arrête l'appel par internet et ferme son écran.
  Refus `callee_unreachable` du serveur : le bouton est proposé tout de suite, sans écran d'appel.
- Le résultat reste affiché 1,8 s puis l'écran se ferme, sauf si l'appel par téléphone est proposé.

- **Le client ne voit jamais le nom du livreur pendant l'appel** : seulement « Votre livreur ». Le
  serveur envoie `peerName` vide, le natif affiche alors le rôle. Le livreur voit le nom du client.

### Délais (identiques sur les deux systèmes)

| Quoi | Durée |
|---|---|
| Signe de vie (`/sync`) | 2 s en sonnerie, 15 s en conversation |
| `/accept` sans réponse | rejoué chaque seconde |
| L'autre doit arriver après « décroché » | 20 s, sinon `lost` |
| L'autre a disparu en conversation | 15 s |
| Notre propre réseau coupé | 40 s |
| Sonnerie, durée maximum, repli par téléphone | envoyés par le serveur (`settings_app`) |

## Fichiers JavaScript (`src/features/calls/`)

| Fichier | Rôle |
|---|---|
| `context/CallContext.tsx` | `CallProvider` : configure le module, fait enregistrer le téléphone, relaie le socket. `useCalls()` → `available`, `snapshot`, `fullScreenBlocked` |
| `hooks/useOrderCall.ts` | Bouton « Appeler » : appeler, revenir à l'appel, appeler par téléphone |
| `hooks/useKnownOrder.ts` · `useDriverName.ts` | Commande déjà chargée (livreur ou client) · nom du livreur |
| `hooks/useOnCallStart.ts` | Prévient l'écran courant qu'un appel prend le son |
| `services/startCall.ts` · `callService.ts` | Lancement et messages de refus · HTTP `/call` |
| `services/callDevice.ts` | « Ce téléphone sait sonner, à telle adresse » : `POST /call/device` **une seule fois**, gardé sur le téléphone, revérifié au plus une fois par semaine (ou si le compte, l'adresse ou la version change). Retiré à la déconnexion |
| `services/callLabels.ts` | Textes traduits et couleurs `DS` donnés au natif |
| `services/callPage.ts` | Lien d'appel, push « Appel manqué », page déjà à l'écran |
| `components/CallPage.tsx` · `CallBar.tsx` | Page d'appel · rappel de l'appel en cours |

`src/services/audio/callAudio.ts` : qui a le droit au son (voir « Son »).

## Module natif (`modules/voice-call`)

`index.ts` = contrat, `VoiceCall` vaut **`null`** sur le web et les anciennes builds.

- Fonctions : `configure`, `getPushToken` (`null` = notifications coupées), `getState`, `isBusy`
  (appel de l'app **ou** de l'opérateur), `startOutgoing`, `receiveIncoming`, `updateState`,
  `showCallScreen`, `canUseFullScreen`, `openFullScreenSettings`.
- Événements : `onCallState` (photo de l'appel), `onPushToken` (adresse de sonnerie changée).
- ⚠️ La photo donnée au JavaScript ne porte **jamais** le jeton, la clé d'appel ni le numéro.
- `configure` est **gardé sur le téléphone** (adresse du serveur, compte, textes, couleurs) :
  réveillé par une push, le natif n'a que ça. Aucun secret n'y est écrit. Compte `null`
  (déconnexion) : ce téléphone ne sonne plus.
- Ajouter un texte = `callLabels.ts` **+** `CallLabel.kt` **+** `CallLabel.swift`.

Même découpage des deux côtés (`ios/*.swift`, `android/…/voicecall/*.kt`) :

| Fichier | Rôle |
|---|---|
| `CallManager` | Le **seul** appel du téléphone, et ce qui l'affiche |
| `CallSession` | Un appel : états, délais, dialogue avec le serveur |
| `CallEngine` | Voix Agora (audio seul), un moteur par appel |
| `CallApi` · `CallCredentials` | `/sync`, `/accept`, `/end` avec `x-call-secret` · identifiants |
| `CallAudio` | Android : priorité du son et tonalité d'attente · iOS : session audio et sorties (oreille, haut-parleur, casque, Bluetooth) |
| `CallText` · `CallLabel` · `CallConfig` · `CallSnapshot` | Phrases · textes · réglages gardés · photo |
| iOS : `CallSystem`, `CallPush` | CallKit · push VoIP (PushKit) |
| iOS : `CallWindow`, `CallScreen`, `CallControls`, `CallAvatar`, `CallRingback` | Écran SwiftUI · tonalité |
| Android : `CallService`, `CallNotifications`, `CallActionReceiver` | Service de premier plan · notification d'appel · ses boutons |
| Android : `CallActivity`, `CallScreenView`, `CallViews`, `CallRinger` | Écran · sonnerie |
| Android : `CallTelecom`, `CallMessagingService` | Telecom (sorties du son comprises) · messages Firebase |

### iPhone

- **Règle d'Apple** : toute push VoIP doit afficher un appel, sinon iOS cesse de les livrer.
  `CallPush` déclare donc toujours l'appel à CallKit, même périmé (terminé aussitôt).
- `ios/yaammoo/Info.plist` : `UIBackgroundModes` `voip` et `audio`, texte du micro.
  `yaammoo.entitlements` : `applinks:yaammoo.rauval.com`. Recopiés dans `app.json`, mais ce sont
  les fichiers de `ios/` qui comptent (projet non-CNG, [structure.md](./structure.md)).
- CallKit ouvre et ferme le son. S'il ne l'a pas fait 2 s après, l'app l'ouvre elle-même.

### Android

- `CallMessagingService` (priorité 10) reçoit tous les messages Firebase, garde les appels et
  laisse **tout le reste** à `expo-notifications`, dont il hérite.
- Écran verrouillé : notification « appel » en plein écran. Android 14+ peut refuser ce droit
  (`fullScreenBlocked`) : l'appel arrive en bannière, et l'onglet Contact propose le réglage.
- Service de premier plan `phoneCall|microphone` ; canaux `yaammoo_calls_incoming` (haute
  importance) et `yaammoo_calls_ongoing` (discret). Sonnerie = celle du téléphone.
- **Telecom est facultatif** (Android 8+) : refusé par le téléphone, l'appel marche quand même.
- **Bluetooth** : `BLUETOOTH_CONNECT` apparaît dans la liste des permissions du Play Store parce
  que `core-telecom` la déclare (nom du casque). L'app ne la demande **jamais** à la personne, et
  l'appel passe quand même dans le casque.
- ⚠️ Versions fixes : Agora `4.6.4` sur les deux systèmes ; `core-telecom` reste en `1.0.1`
  (1.1.0 demande un compileSdk et un Kotlin plus récents que ceux du SDK 57).
- ⚠️ Kotlin, bloc `X().apply { … }` : un nom que X possède aussi (`context`, `engine`…) désigne
  celui de X, sans erreur à la compilation. Lire la valeur avant le bloc (`CallEngine.join`).

## Son

Pendant un appel, le son du téléphone appartient à l'appel. Lire ou enregistrer une note vocale
changerait ses réglages et couperait la conversation.

- `inCall()` / `blockedByCall()` : ni lecture, ni micro, ni son de message pendant un appel.
- `releaseSound()` : **avant** l'appel, les notes vocales rendent le son. ⚠️ Pas après : sur iPhone,
  `expo-audio` ferme la session un instant après une pause, donc celle de l'appel.
- Une note en cours d'enregistrement n'est pas perdue : arrêtée, elle attend l'envoi.
- Tout nouvel écran qui joue ou enregistre un son passe par `callAudio.ts` et `useOnCallStart`.

**Tonalité d'attente** : fichiers `voice_call_ringback.wav`, produits par
`modules/voice-call/sounds/ringback.py` (cinq tonalités, `classique` par défaut). La changer =
régénérer **les deux** fichiers (`android/src/main/res/raw/`, `ios/Sounds/`) puis une nouvelle
build : une OTA ne change pas un fichier natif.

## Avant de publier

Les appels demandent une **nouvelle build** iPhone et Android, jamais une OTA.

1. Serveur : migrations 111, 112 et 113, `AGORA_APP_ID` et `AGORA_APP_CERTIFICATE`, `APNS_BUNDLE_ID` réel.
2. Apple Developer, App ID `com.rauval.yaammoo` : cocher **Associated Domains** avant la build.
3. Play Console : déclarer le service de premier plan (appel, micro) et le **plein écran**
   (motif : appels).
4. Confidentialité des deux stores : voix (appels, notes vocales), numéro montré à l'autre
   personne pour l'appel par téléphone.
5. Numéro de version à choisir. Les anciennes versions ne sonnent pas : l'appelant reçoit
   `callee_unreachable`, donc le bouton « Appeler par téléphone ».

## Limites connues

- iPhone : micro jamais autorisé **et** réponse téléphone verrouillé → iOS peut ne pas montrer la
  question du micro, l'appel échoue (« Autorisez le micro pour parler »).
- Android : une app « forcée à l'arrêt » dans les réglages ne reçoit plus rien, comme toute app.
- Téléphone éteint, sans réseau ou en « Ne pas déranger » (iPhone) : il ne sonne pas, l'appelant
  voit le repli par téléphone.

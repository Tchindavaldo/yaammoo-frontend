# Consignes projet — yaammoo (React Native / Expo)

Ce fichier est **versionné** : ses règles s'appliquent automatiquement sur tout
PC où le projet est cloné/pull, dans n'importe quelle session Claude Code.

> **30 règles numérotées R1 → R30.** Toute nouvelle règle ajoutée à ce fichier
> DOIT recevoir le numéro suivant (R18, R19, …) et le total ci-dessus doit être
> mis à jour. On cite une règle par son numéro (ex. « R1 » pour le style de réponse).

## R1 — Style de réponse (OBLIGATOIRE)

**Réponses COURTES.** Aller droit au but : le résultat, pas le cheminement.

- Pas de récapitulatif exhaustif des fichiers modifiés ni de tableaux explicatifs
  si l'utilisateur ne les demande pas. Quelques lignes suffisent.
- Ne pas reformuler la demande, ne pas annoncer ce qu'on va faire : le faire.
- Signaler un problème réel en 1 phrase, sans développer les alternatives.
- Répondre à une question posée = la réponse seule, sans contexte superflu.

**Plafonds DURS** (non négociables, y compris après un gros travail) :

| Type de message | Plafond |
|---|---|
| Question fermée (oui/non, « as-tu touché à X ? ») | **1 à 2 phrases**, la réponse et rien d'autre |
| Compte rendu après modif de code | **3 lignes MAX** |
| Explication demandée explicitement | **10 lignes MAX** |

**INTERDIT sauf demande explicite** :
- Lister les fichiers modifiés avec liens et numéros de ligne — l'utilisateur a le diff.
- Citer des extraits de code déjà écrits, ou expliquer *comment* on a codé.
- Les sections « Conséquences », « À valider », « Note », « Ce que je n'ai pas fait ».
- Proposer la suite du travail (« Tu veux que je… ? ») : s'arrêter après le résultat.
- Les puces qui détaillent chaque changement une par une.

> ⚠️ Après une modification, la réponse par défaut est **une seule phrase** disant
> ce qui marche maintenant. Rien de plus. Si un vrai blocage existe, l'ajouter en
> 1 phrase. Un travail long ne justifie JAMAIS une réponse longue.

## R2 — Périmètre : NE JAMAIS aller dans le backend sans permission (OBLIGATOIRE)

**Interdit d'ouvrir, lire, explorer ou modifier `BACKEND/` (ou `../BACKEND/`)
sans demande ou autorisation EXPLICITE de l'utilisateur.** Pas de `Read`, pas de
`grep`, pas d'agent, même « juste pour comprendre » ou « pour vérifier un
contrat d'API ».

- Le travail par défaut se fait UNIQUEMENT dans le frontend.
- Si un contrat backend est nécessaire, l'utilisateur le fournit. À défaut,
  faire un `curl` sur l'endpoint — jamais lire le code source du backend.
- En cas de doute réel et bloquant : demander la permission, puis attendre.

## R3 — À lire en DÉBUT de session (OBLIGATOIRE)

> **AU TOUT PREMIER MESSAGE de chaque conversation**, le hook
> `.claude/hooks/session-start-read.sh` (déclaré dans `.claude/settings.json`)
> injecte automatiquement **ce fichier** et `architecture/README.md` en entier.
> La lecture est garantie côté harness — rien à invoquer, aucun `Read` à faire.
>
> **Accusé obligatoire** : la toute première réponse de la session doit commencer
> par la ligne fournie par le hook, seule sur sa ligne :
> `✅ CLAUDE.md lu en entier (N l., 17 règles R1→R17) + architecture/README.md (M l.)`
> Absence de cette ligne = hook non déclenché : le signaler et le réparer.

Lis **`architecture/README.md`** (à la racine) avant de travailler : il donne une vision
360 du projet (structure des fichiers, features isolées, contextes, hooks).

**⚠️ INTERDIT : lancer un agent Explore pour "découvrir" le projet.** `architecture/README.md`
et les fichiers `.md` par feature ont été rédigés précisément pour éviter cette perte de temps.
Lis avec `Read` direct (1 seul appel outil) — c'est suffisant. Ne lance un agent Explore ou
`grep`/`find` supplémentaire QUE si tu cherches quelque chose d'ultra-précis introuvable dans
`architecture/` (ex. une signature de fonction exacte). Pas pour "comprendre le projet".

**Backend yaammoo** : avant de toucher `BACKEND/`, lire `BACKEND/architecture/structure.md`
avec `Read` direct (1 appel).

**ai_browser2** : si la tâche touche le paiement MobileWallet, lire
`../../ai_browser2/ARCHITECTURE.md` avec `Read` direct (1 appel).

**Tenir à jour** : dès qu'un travail modifie la structure (nouveau fichier,
composant, hook, feature) ou rend une description obsolète, **mets à jour**
`architecture/README.md` et les fichiers `.md` concernés avant de clore.

## R4 — Architecture & modularité (OBLIGATOIRE)

L'architecture doit rester **propre, moderne, modulaire**. Règles non négociables :

- **Taille de fichier : viser ~400 lignes, 500 = plafond DUR.** Au-delà de 500,
  découper obligatoirement. Un fichier doit se lire d'un coup (par un humain ET
  par l'agent qui doit le parcourir). Si un fichier que tu touches dépasse, scinde-le
  avant de clore.
- **Un fichier = une responsabilité claire.** On découpe en modules par domaine ;
  on n'empile jamais dans un gros fichier fourre-tout.
- **Features isolées sous `src/features/`** : chaque feature (auth, checkout, orders,
  notifications, etc.) vit dans son dossier avec hooks, components, et types locaux.
- **Contextes React pour l'état partagé** : AuthContext, OrderContext, NotificationContext,
  SocketContext. Pas de props drilling.
- **Hooks partagés sous `src/services/`** : useSocketEvents, useNotificationSetup, etc.

## R5 — Convention de branches Git (OBLIGATOIRE)

> ⚠️ Cette section parle **exclusivement de branches Git** (`git checkout -b ...`).
> Elle n'a rien à voir avec l'organisation des dossiers/features dans le code.
> Quand on dit "isoler un travail", on parle de **l'isoler sur sa propre branche Git**.

**Deux branches principales, jamais de code directement dessus :**

| Branche | Rôle | Builds / OTA | Backend appelé |
|---|---|---|---|
| `main` | **PROD** (vrais clients) | Xcode Cloud prod (TestFlight + App Store), Play `production`, OTA `production` | prod |
| `dev` | **TEST** (testeurs internes) | Xcode Cloud DEV (TestFlight Internal Testing Only), OTA `test` | test |

Cycle : `feature/…` ou `debug/…` → fusion dans `dev` → test sur les builds
`dev` → fusion de `dev` dans `main` → build / OTA prod. Les workflows refusent
toute publication prod hors de `main` (`eas-update.yml`, `android-release.yml`).

**Règle d'or : ne jamais coder directement sur `main` ni sur `dev`.** Créer la
branche avec le bon préfixe AVANT de toucher au code, puis travailler dessus.

**Déjà sur une branche de travail (`feature/…`, `debug/…`) : on CONTINUE dessus.**
Le travail suivant se fait sur la branche courante — ne jamais repartir de
`main` pour créer une nouvelle branche. Une nouvelle branche ne se crée que si
l'utilisateur le demande, et alors DEPUIS la branche courante, sauf s'il dit
explicitement « depuis main ».

Sont concernés (liste non exhaustive) : nouvelle feature, refacto, ajout/duplication
de composant, modification d'un flux, correction de bug. Seules les retouches
ultra-mineures (typo, commentaire, log) peuvent rester sur la branche courante.

Toujours préfixer les branches selon leur nature :

- `debug/<sujet>` — **investigation/résolution d'un bug précis**. Une branche par
  bug. Ex: `debug/checkout-validation`, `debug/socket-reconnection`.
- `feature/<sujet>` — nouvelle fonctionnalité ou durcissement d'une feature.
  Ex: `feature/payment-integration`, `feature/wallet-panier`.
- `backup/<sujet>` — sauvegarde d'un état (ne pas y travailler).

Règles de création :
- **Branche de debug** (sur `main`, ou demandée) : `debug/`, créée depuis la
  branche d'où vient le problème (pas depuis `main`).
- **Tout travail de feature / changement moyen ou important** part de `dev`
  UNIQUEMENT si on est sur `main` ou `dev` ; sinon il continue sur la branche
  courante (voir la règle d'or).

## R6 — État & Contextes (OBLIGATOIRE)

**Les contextes React sont la source de vérité** pour l'état partagé. Règles :

- **AuthContext** : user connecté, tokens, refresh logic.
- **OrderContext** : panier utilisateur, commandes pendingToBuy / pending.
- **NotificationContext** : notifications reçues, détails, deep-linking.
- **SocketContext** : connexion Socket.IO, rooms, handlers d'événements.

**Ne JAMAIS** :
- Stocker l'état partagé en dehors des contextes (pas de singletons globaux, pas
  de Redux sans raison).
- Bypasser un contexte avec `AsyncStorage` pour de l'état temps réel.
- Props drilling sur plus de 2 niveaux — utiliser un contexte.

## R7 — Tests & Validation (RECOMMANDÉ)

- Frontend : tester en Expo Go (mobile) ET en dev build (comportement natif FCM/etc.).
- Checkout : valider `validateDelivery()` + `validateStock()` avant envoi API.
- Socket : vérifier la reconnexion (débrancher WiFi, puis reconnecter).
- Notifications : tester en foreground (notification reçue) ET en background (app fermée).

## R8 — Secrets & Configuration

`.env` est gitignoré et ne doit JAMAIS être commité. Ne pas hardcoder de secret
dans le code ; tout passe par `src/api/config.ts` (lecture d'environnement).

Configuration centralisée :
- `apiUrl` (backend REST)
- `socketUrl` (backend Socket.IO)
- `Firebase` (projectId, appId, messagingSenderId)
- `Google Sign-In` (clientId)

## R9 — Documentation

Après toute modif des features/hooks/components, **mettre à jour** :
- `architecture/structure.md` : si la structure de fichiers change
- `architecture/<feature>.md` : si la feature change (hooks, props, flux)
- `architecture/README.md` : index + stack

## R10 — Expo Router & Navigation

- **File-based routing** : `app/` contient la structure de navigation
  - `(auth)/` : pages non authentifiées (login, register, phone)
  - `(tabs)/` : pages authentifiées (home, shop, cart, notifications, profile)
  - `_layout.tsx` : providers globaux (Auth, Order, Notification, Socket)
- **Deep-linking** : `app.json` configure les schémas custom (ex. `yaammoo://order/:id`)

## R11 — Pattern asyncthunks & API Calls

- Utiliser `axios` avec `Config.apiUrl` comme base
- Encapsuler chaque appel API dans un hook (`useCheckout`, `useOrders`, etc.)
- Gérer les erreurs : toast utilisateur + log backend
- Pas de `try-catch` sans gestion d'erreur (toujours afficher un feedback)

## R12 — Push Notifications & Socket.IO

**Hybride** :
- Token Expo (`ExponentPushToken[...]`) en Expo Go → détecté et envoyé à Expo Push API
- Token FCM natif en dev build/production → envoyé à Firebase Cloud Messaging
- Backend dispatcher détecte le format et route automatiquement

**Socket.IO** :
- Connexion au boot (AuthContext)
- Rejoins les rooms au login : `app:<appId>`, `user:<userId>`
- Écoute les événements de paiement : `payment.settled`, `order.status_changed`
- Gère la reconnexion automatiquement

## R13 — Flux de paiement (IMPORTANT)

**Deux points d'entrée pour le paiement** :
1. **CheckoutSheet** (home) : après "Buy"
2. **CartCheckoutSheet** (panier) : après "Buy individuel"

**Ordre logique** :
1. Valider stock + livraison → `validateStock()` + `validateDelivery()`
2. **Créer/mettre à jour la commande** → `POST /order` ou `PUT /order/tabs/:userId`
3. **Lancer le paiement** → `POST /payment` (backend MobileWallet)
4. Afficher overlay paiement + numéro de paiement DIFFÉRENT du numéro de livraison
5. Écouter le verdict via Socket.IO (`payment.settled`) ou faire un polling
6. Afficher le résultat (succès / échec)

**Numéro de paiement** :
- **Généré par le backend MobileWallet** (clé API de l'app yaammoo)
- **DIFFÉRENT du numéro de livraison** (celui du livreur)
- Affiché au user pendant la saisie du code USSD
- Permet au user de vérifier avec le SMS reçu de l'opérateur

## R14 — Clé API MobileWallet

La clé API pour les paiements yaammoo doit être :
- Configurée dans les variables d'environnement du backend yaammoo
- **Jamais exposée au frontend** (tous les appels `/pay` passent par le backend yaammoo)
- Protégée comme un secret sensible (.env gitignoré)

## R15 — Emojis : statut SEULEMENT (OBLIGATOIRE)

**Aucun emoji décoratif**, nulle part : ni dans le code, ni dans les commentaires,
ni dans la doc, ni dans les logs, ni dans les messages de commit.

INTERDIT (décoratif) : `⭐` `📏` `🚨` `🎉` `🎬` `🎁` `🚀` `🔔` `🛵` `🍽` `🥤` `★` `➕`…
Pour mettre en avant, utiliser du **texte** (`IMPORTANT`, `NOTE`, `OBLIGATOIRE`)
ou le gras Markdown. Une icône d'interface passe par `Ionicons`, jamais par un
caractère emoji.

AUTORISÉ (statut, valeur sémantique) : `⚠️` avertissement · `✅` / `✓` succès ·
`❌` erreur · `✕` fermeture. Ils portent une information lue d'un coup d'œil dans
les logs, les tableaux de doc et les encadrés — on les garde.

> S'applique à l'identique au **backend** (`BACKEND/CLAUDE.md`, R19).
> Un emoji décoratif croisé dans un fichier qu'on touche = le retirer avant de
> clore, même s'il était déjà là. Les emojis de statut, on n'y touche pas.

## R16 — Jamais de composant partagé entre écrans (OBLIGATOIRE)

**Ne JAMAIS modifier un composant utilisé par un autre écran pour les besoins
de l'écran courant. On DUPLIQUE, toujours.**

Quand un écran a besoin d'un composant qui existe déjà ailleurs (overlay, tab,
card, ligne de validation…), on en fait une **copie dédiée** dans le dossier de
la feature courante, puis on l'adapte librement. On n'ajoute pas de prop
`variant`/`height`/`mode` à l'original pour couvrir les deux cas.

- Pourquoi : une prop ajoutée « juste pour ce cas » fait porter à l'original le
  risque de casser l'écran d'origine à chaque évolution. Deux écrans qui se
  ressemblent aujourd'hui divergent demain.
- Nommage : préfixer la copie par le domaine (`GroupedExpressOverlay` copié de
  `CheckoutExpressOverlay`), et le dire en commentaire d'en-tête.
- La duplication vaut pour les **composants** (rendu/UI). Les **services purs**
  et utilitaires sans état (`verifyBonusCode`, `groupCartOrders`,
  `extractPeriodDate`…) restent partagés : ils n'ont pas de rendu à faire
  diverger.
- Un fichier dupliqué reste soumis à R4 : s'il dépasse 500 lignes, le découper.

## R17 — Builds et tests : TOUJOURS demander avant (OBLIGATOIRE)

**Aucun build ni test lancé sans l'accord explicite de l'utilisateur**, donné
dans le message en cours. Demander d'abord, attendre la réponse.

- **Jamais de compilation Android en local** (`./gradlew`, `expo run:android`,
  `expo prebuild` suivi d'un build…) : trop long, et la machine n'a ni le temps
  ni les ressources. Un build Android passe par **EAS** (profil dev), et
  seulement après accord.
- Même règle pour tout build iOS, test automatisé ou commande lourde
  (installation de dépendances de build, téléchargement Gradle…).
- Sans build possible, vérifier par relecture du code et le dire en 1 phrase
  dans le compte rendu.

## R18 — Couleurs : design system `DS` uniquement (OBLIGATOIRE)

Toute couleur passe par `DS` (`src/theme/ds.ts`) : **jamais de hex/rgba en dur**
dans un composant (orange de marque `DS.accent`, variantes `DS.accentAlpha(a)`,
surfaces `DS.slate100`, etc.). Changer le thème = changer `ds.ts`.

## R19 — Safe-area basse : une seule source (OBLIGATOIRE)

Toute nouvelle page, bottom sheet ou élément qui touche le bas de l'écran
prend la safe-area basse via `src/hooks/usePageBottomInset.ts`. **Jamais**
`insets.bottom` brut ni une marge en dur. Détail : `architecture/blur-safe-area.md` §4.

- **Page entière** (hors `(tabs)`) : envelopper dans `ShopPageFrame` (ou
  équivalent), qui réserve `usePageBottomInset()` et tronque le contenu au-dessus.
  Le contenu scrollable n'ajoute alors ni inset ni grosse marge basse.
- **Pied de page fixe** (barre, bouton) : `ownFooter` sur le cadre, et le pied
  absorbe `useFooterBottomInset()` en `paddingBottom`, sans padding bas en plus
  (sinon la bande est poussée et ne s'aligne plus avec les autres pages).
- **Bottom sheet** (`<Modal>` ancré en bas) : `useSheetSafeInsets()`.
- **JAMAIS de marge / padding bas ajouté en plus de la safe-area** (ni
  `16 + insets.bottom`, ni `marginBottom` sur le dernier élément) : l'espace
  bas de TOUTE page, sheet ou pied est garanti par ce seul hook.
- Régler une valeur = modifier `PAGE_INSET_RATIO` (iOS / Android) dans ce seul
  fichier ; ne jamais recopier le ratio ailleurs.
- Couleur de la bande = `SAFE_AREA_BG` (même fichier) ; `SAFE_AREA_DEBUG = true`
  la colore en orange pour vérifier l'alignement. Jamais de couleur en dur.

## R20 — OTA : toujours via GitHub Actions (OBLIGATOIRE)

Une mise à jour OTA se publie **uniquement** via le workflow `.github/workflows/eas-update.yml`
(`workflow_dispatch` : `channel` + `message`), jamais par `eas update` en local
(bundle ~90 Mo, connexion trop lente). Le workflow charge les variables EAS
(`EXPO_PUBLIC_ORS_KEY`…). Pousser la branche d'abord, puis déclencher le workflow
sur cette branche (`gh` absent : API GitHub `POST …/actions/workflows/eas-update.yml/dispatches`).

**Canal `production` = vrais clients : publié UNIQUEMENT depuis `main`** (le
workflow refuse toute autre branche). Le canal `test` (builds TestFlight internes,
backend de test) se publie depuis `dev`. Détail : `architecture/http-versioning.md`.

## R21 — Plusieurs options : DEMANDER, ne rien inventer (OBLIGATOIRE)

Quand une action a plusieurs options possibles (ex. workflow avec cases a cocher, mode permanent ou non, deployer ou non, quelle branche), DEMANDER a l utilisateur laquelle prendre AVANT d agir. Ne jamais choisir une option ni inventer un parametre qu il n a pas donne. Regarder comment l action a ete lancee precedemment ne suffit pas : demander.

## R22 — Messages : toast GLOBAL uniquement, jamais d'alerte native (OBLIGATOIRE)

Tout message affiché à l'utilisateur (succès, erreur, information) passe par le
toast global : `showToast(message, "success" | "error" | "info")`
(`src/services/globalToast.ts`, rendu par `GlobalToastHost` dans `app/_layout.tsx`,
composant `src/components/Toast.tsx` : en haut, premier plan, fermeture par glissement).

- **INTERDIT** : `Alert.alert(...)` (modal natif), pour un message **comme pour une
  confirmation à choix** (Annuler / Confirmer) : la confirmation se fait dans l'UI
  de l'app (bloc inline ou sheet custom), jamais par une alerte native.
- Un écran qui a déjà son `<Toast>` local peut le garder ; tout nouveau code appelle `showToast`.
- **Tout `<Modal>`** pose `<GlobalToastHost modal />` en dernier enfant : sur Android
  une Modal est une fenêtre au-dessus de l'app, sans cet hôte le toast passerait dessous
  (pile d'hôtes, seul le premier plan affiche ; inactif sur iOS).

## R23 — ARGENT : relecture OBLIGATOIRE, aucun chiffre de mémoire (OBLIGATOIRE)

**Yaammoo manipule de l'argent réel.** Une erreur de chiffre = un marchand mal
payé, de l'argent perdu, un litige.

1. **Source** : [`architecture/money-rules.md`](./architecture/money-rules.md),
   copie du fichier backend (à resynchroniser à chaque changement côté backend).
   Le frontend n'est **jamais** la vérité de l'argent : il affiche ce que le
   backend renvoie, et tout montant envoyé est recalculé côté serveur.
2. **Aucun chiffre d'argent de mémoire.** Un chiffre non vérifié est annoncé
   comme tel.
3. **Appliqué par le harness** (hooks `.claude/hooks/`) :
   - `money-context.sh` (UserPromptSubmit) réinjecte `money-rules.md` à CHAQUE
     message qui parle d'argent ;
   - `require-money-rules.sh` (PreToolUse) BLOQUE toute modification d'un
     fichier d'argent (`src/features/wallet|checkout|payment|cart|bonus/`…),
     toute écriture SQL sur une table d'argent et tout déploiement si
     `money-rules.md` n'a pas été relu (Read) dans les 15 dernières minutes ;
   - `money-read-marker.sh` (PostToolUse) note la relecture ;
   - `install-money-guard.sh` (SessionStart) installe le mod `money-guard`
     (dépôt backend, `claude-mods/`) : règles dans le prompt système à chaque
     tour + blocage en double.

## R24 — Build Android Play Store : notes de version FIXES (OBLIGATOIRE)

Le build de production passe par `.github/workflows/android-release.yml`
(toutes les ABIs, x86 inclus pour les émulateurs), lancé depuis `main` pour la
piste `production` (le workflow refuse toute autre branche). Chaque soumission porte
TOUJOURS ce message « Nouveautés », sans le changer :

> Corrections de bugs, améliorations de la stabilité et de l'interface utilisateur.

Il vit dans `distribution/whatsnew/whatsnew-fr-FR` (lu par le workflow).

## R25 — Maquettes : un seul canvas « Yaammoo — Design » (OBLIGATOIRE)

Toute nouvelle maquette / variante d'interface se crée dans le canvas Design
existant, **jamais dans un nouvel artifact** :
https://claude.ai/artifact/EQX6WSUfNmPW1dgnb8GJti

- Un nouveau sujet (écran, flux) = une **nouvelle page** du canvas
  (`pages` de `project/canvas.json`), ses artboards rattachés via `page`.
- Un sujet existant (ex. Portefeuille, Retrait) : ajouter les artboards sur
  sa page.

## R26 — Fichier > 500 lignes croisé : découpé AUTOMATIQUEMENT (OBLIGATOIRE)

Tout fichier de code **modifié** pendant une tâche et qui dépasse le plafond
R4 (500 lignes) est **découpé dans la même tâche**, sans attendre qu'on le
demande ni le signaler comme « à faire plus tard ».

- Découper par responsabilité (R4) : sous-composant, hook, util pur, styles.
- Le comportement ne change pas ; on le dit en 1 phrase dans le compte rendu.
- Le code mort (jamais appelé) croisé à cette occasion est retiré.
- Exclus : fichiers de données (`locales/*.json`) et docs `architecture/*.md`.
- **Appliqué par le harness** : `.claude/hooks/enforce-file-size.sh`
  (PostToolUse Edit/Write) renvoie un message bloquant dès qu'un fichier de
  code modifié dépasse 500 lignes.

## R27 — Socket : il ENVOIE la donnée modifiée, l'app l'APPLIQUE (OBLIGATOIRE)

Un socket qui signale un changement porte **la donnée modifiée** (ex.
`fastfoodUpdated { fastFood }` = vue home complète de la boutique). L'app
l'applique telle quelle dans son contexte, **sans refaire de GET**.

- **Interdit** : un socket « ping » (`{ ids }` seul) qui oblige chaque appareil à
  relancer une requête, quand la donnée peut être envoyée.
- Seule exception : la donnée ne tient pas dans un socket (réglage global qui
  change tout le catalogue) ou dépend du user (offre de livraison). L'app relance
  alors **en silence, en arrière-plan**, le même rafraîchissement que le retour
  au premier plan (`refreshLoadedSilently`) : jamais de loader, jamais d'écran vidé.
- Détail : `architecture/socket-events-client.md` (`fastfoodUpdated`,
  `fastfoodsChanged`, `fastfoodsHidden`). Règle identique côté backend (R24).


## R28 — Bottom sheet : voile en FONDU, sheet qui MONTE du bas (OBLIGATOIRE)

Toute bottom sheet (`<Modal transparent>` ancrée en bas) : le **voile noir
apparaît en FONDU**, la **sheet MONTE du bas** à l'ouverture et **redescend** à
la fermeture (comme `AccountSheet`). Modal en `animationType="none"` + hook
`src/hooks/useSheetAnimation.ts`. `animationType="slide"` fait monter le VOILE
avec la sheet : interdit ; `"fade"` seul fait apparaître la sheet en fondu :
interdit aussi. Seule une page plein écran (Modal non transparente, ex.
`LegalReadSheet`) peut glisser. Détail : `architecture/blur-safe-area.md`.

## R29 — Fin de travail : DEMANDE de fusion dans `dev` (OBLIGATOIRE)

Dès qu'un travail est fini sur une branche de travail (`feature/…`, `debug/…`,
branche de session), on **ne s'arrête pas** sur cette branche en silence :

1. **Une seule branche de travail par session** : on continue sur la branche
   courante, on n'en crée pas de nouvelles à chaque demande.
   **Jamais de branche `claude/…`** (branche de session cloud) : on travaille
   sur `feature/<sujet>` ou `debug/<sujet>`. Bloqué par
   `.claude/hooks/no-claude-branch.sh` (PreToolUse Bash : création, bascule ou
   push d'une branche `claude/…` refusés), même si l'environnement en impose une.
2. **Demander la fusion avec l'outil `AskUserQuestion`** (boutons Valider /
   Refuser), jamais par un simple message texte : l'utilisateur clique, on agit.
3. **Valider** = fusion de la branche dans `dev` + push de `dev`, une seule fois.
   **Refuser** = rien n'est fusionné, et on le dit en 1 phrase.
4. Ne jamais laisser croire qu'un travail est dans `dev` s'il n'y est pas.

**Appliqué par le harness** : `.claude/hooks/ask-merge-before-stop.sh` (hook
`Stop`) bloque la fin du tour tant que la branche a des commits absents de
`origin/dev` **qui changent des fichiers** (de simples commits de fusion ne
comptent pas), et exige la demande `AskUserQuestion`. Règle identique côté backend (R25).

## R30 — Language: English + correction of the user's message (MANDATORY)

The owner is learning English. Every reply is written **in simple English**.
Each reply starts with a block quoting the owner's last message rewritten in
correct English (the corrected sentence only, no grammar lesson):

> **Correct sentence:** <owner's message, corrected>

R1 still applies to the rest of the reply. Code, commits and `architecture/`
docs keep their current language.

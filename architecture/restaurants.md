# Restaurants — home client (liste des boutiques)

Feature du **home** : liste paginée des boutiques, chacune rendue par un design
tournant, plus le carrousel de bannières.

> Bannières : voir [home-banners.md](./home-banners.md).
> Events socket : voir [socket-events-client.md](./socket-events-client.md).

---

## Fichiers

```
src/features/restaurants/
├── context/FastFoodContext.tsx     # Assemblage : identité, retour réseau, recherche, loadMore, `value` mémoïsée
├── context/ShopRevealContext.tsx   # Révélation groupée d'UNE boutique (+ revealAnim)
├── context/PageRevealGate.tsx      # Scroll figé jusqu'à la révélation d'une page insérée
├── hooks/useFastFoodPagination.ts  # Contexte : curseurs, verrous de page, file d'insertion, troncature ; FILL_PLACEHOLDERS
├── hooks/useFastFoodFetch.ts       # Contexte : fetchPage, refreshLoadedSilently (identités STABLES), loading/error/bannières, garde-fou splash
├── hooks/useFastFoodSocketUpdates.ts # Contexte : injection socket (menus, boutiques, offres livraison), sans refetch
├── hooks/useFastFoodHomeSettings.ts  # Contexte : `homeSettings` serveur + copie gardée du lancement précédent
├── hooks/useFastFoods.ts           # Wrapper context (filtre « boutique sans plat »)
├── hooks/useBannerLoop.ts          # Boucle infinie du carrousel (clones, téléport, autoplay, scrollX)

├── hooks/useHomeListScroll.ts      # Home : loader bas (Animated, sans rendu), fetch à l'entrée des fantômes, tap onglet Home, bords de la liste native
├── hooks/usePageRevealLock.ts      # Home : verrou de page (PageRevealGate), déblocage au calme, onContentSizeChange
├── hooks/useHomeListData.ts        # Home : listData (bannière + boutiques + fantômes), firstScreenUris, drawDistance (échauffement)
├── hooks/useHomeListRenderers.tsx  # Home : renderItem / keyExtractor / getItemType / pied de liste — STABLES
├── hooks/useHomeCheckout.ts        # Home : menu choisi, CheckoutSheet, toast, onMenuClickStable (ref figée)
├── hooks/useToutLoader.ts          # « Tout » pendant une requête : loader, puis squelettes SEULEMENT si ≥ 1 boutique (retour d'un tab compris)
├── category/                       # Tabs catégorie : données, grille et liste native SÉPARÉES de « Tout » (voir « Tabs catégorie »)
├── utils/deliveryUtils.ts
├── utils/shopDeliveryFee.ts        # Libellé livraison des cartes : "gratuit" si deliveryOffer.active, sinon tarif le moins cher des zones (périodiques + express)
├── utils/designCycle.ts            # Table UNIQUE designIndex → DesignN (DesignRouter + getItemType du home)
├── utils/homeListConfig.ts         # Home : constantes mesurées (DRAW_DISTANCE, GHOST_COUNT, seuils…), BANNER_ITEM, CATEGORIES
├── utils/homeClientSettings.ts     # Home : taille de page + distance de préchargement venues du serveur (`clientSettings`), valeurs de secours, copie gardée
├── utils/normalizeFastFood.ts      # normalizeMenu / normalizeFastFood (payload backend → format UI), fonctions pures
├── utils/quantityShortcuts.ts      # Raccourcis « x2 / x3 » (x4 tablette) du 1er plat quand la rangée a moins de plats que de cartes visibles ; ids `<menuId>__x<qté>`
└── components/
    ├── home/                       # Morceaux de l'écran home : HomeHeader, HomeFullScreenStates (chargement / erreur), HomeLocationBanner (bandeau « Localisation désactivée »), homeScreenStyles
    ├── DesignRouter.tsx            # Aiguille vers Design7/4/5 (designCycle) + ShopRevealProvider
    ├── HeroBanner.tsx              # Carrousel de bannières (+ BannerImage)
    ├── RestaurantHeader.tsx        # En-tête home (recherche, catégories)
    ├── LocationPill.tsx            # Pilule de localisation du header home, rendu par LOCATION_PILL_STYLE ("actuel" | "c" bordée | "d" sombre | "e" rond sans fond | "f" flottante)
    ├── RestaurantCard.tsx · CategoryList.tsx · MerchantHeader.tsx
    ├── ShopSkeleton.tsx            # Copie de CardSkeleton (R16), respiration sur driver NATIF (fantomes : JS-driven saturait le thread UI)
    ├── NativeHomeList.tsx          # Pont JS de la liste NATIVE iOS (modules/home-list) : donnees pre-calculees + evenements
    └── designs/
        ├── DesignItem.tsx          # Enveloppe seule : squelette + fondu + ItemMeta
        ├── item/
        │   ├── config.ts           # Flags, fonds, SKELETON_SIZES, types de props
        │   ├── DesignItemCard.tsx  # Valeurs dérivées (prix, livraison) + aiguillage vers la variante
        │   ├── aere/               # HOME_DESIGN = "aere" (config.ts) : CardV4Aere (segments), CardV5Aere (barre
        │   │                       # flottante), CardV7Aere (jauge) + leurs lignes sous la carte ; labels.ts =
        │   │                       # stock (« N plats dispo » / « Plus que N plats » sous 5, jauge pleine dès 20),
        │   │                       # « gratuite », délai unique. Note de MerchantHeader en « ★ 4.5/5 · N avis »
        │   ├── parts/              # ItemMeta (infos sous la carte), CardBottom (barres basses)
        │   ├── styles/sharedStyles.ts  # Styles partagés entre variantes
        │   └── variants/           # CardV1V2V3 · CardV4V7 · CardV5 · CardV6 (rendu + styles propres)
        │                           # ANDROID, V4 et V5 : barre basse d'origine en `dark` (aucun fond blanc,
        │                           # textes blancs) sur une ombre interne noire (DarkBottomShade, boxShadow
        │                           # inset, pas de degrade) ; chip prix inchange (blanc)
        └── Design1..7.tsx          # Rangées horizontales par boutique
```

Écran : [`app/(tabs)/index.tsx`](../app/(tabs)/index.tsx) — assemblage seul
(contextes, hooks `useHome*`, `NativeHomeList` / FlashList, CheckoutSheet).
L'ordre d'appel `usePageRevealLock` puis `useHomeListScroll` reprend celui des
effets d'avant le découpage.

---

## Liste NATIVE iOS (`feature/home-liste-native`, test)

Réécriture de la liste du home en UIKit, pour sortir le défilement et le
recyclage des lignes du JavaScript (sous FlashList, chaque réutilisation d'une
rangée coûtait un rendu React complet de la boutique et de ses cartes).

```
modules/home-list/                  # Module Expo local (autolinking : ./modules)
├── index.ts                        # requireNativeView('HomeList') + types ; isHomeListAvailable
├── expo-module.config.json
└── ios/
    ├── HomeList.podspec            # ExpoModulesCore + SDWebImage (meme cache qu'expo-image)
    ├── HomeListModule.swift        # Props visuelles, evenements, updateRows, scrollToTop
    ├── HomeListView.swift          # UICollectionView + diffable (identite = position + design), fetch, bords
    ├── HomeListView+Reveal.swift   # Révélation : délégués des cellules, porte bannière + 1re boutique, `resetReveal` / `pump` (retour sur « Tout »)
    ├── HLShopCell.swift            # Rangee : en-tete + cartes horizontales, revelation groupee (8 s max)
    ├── HLMenuCardCell.swift        # Carte 7/4/5 + les 2 lignes SOUS la carte (ItemMeta) + squelettes
    ├── HLMerchantHeaderView.swift  # Logo (taille = prop `shopAvatarSize`, OTA ; hauteur d'en-tete calculee dans HLTheme), nom, « Ouvert », chips, etoiles
    ├── HLCardBottoms.swift         # Zones basses (v7), barres floutees (v4 stock, v5 livraison)
    ├── HLAere.swift                # Design aere (prop `homeDesign`) : zones basses 4/5/7, lignes sous la carte, couleurs DS
    ├── HLBlurBar.swift             # Flou des barres v4/v5 : systeme (`live`) ou photo floutee d'avance (`baked`)
    ├── HLBannerCell.swift          # Carrousel en boucle, autoplay 3,5 s (coupé par défaut), puces, squelette
    ├── HLPerfMonitor.swift         # Sonde TestFlight : images perdues / accrocs / mouvement par geste (CADisplayLink, fil principal)
    ├── HLPreheater.swift           # Rangees sous l'ecran creees au repos avant le 1er scroll (liste allongee par le bas)
    ├── HLFooterCell.swift · HLPrimitives.swift · HLModels.swift · HLTheme.swift
```

- **Sonde de fluidité (`onDiagnostics`, TestFlight et debug seulement)** :
  `HLPerfMonitor.enabled` (reçu de sandbox) la coupe en build App Store. Un
  rapport par geste de scroll (images perdues, accrocs > 50 ms, pire image,
  coût de configuration des rangées), par arrivée de page (durée
  d'application) et un pour le préchauffage (`preheat`). Côté JS (`utils/nativeListDiagnostics.ts`) : journal de
  l'iPhone SEULEMENT, plus aucun envoi Sentry (seul « liste native active »,
  une fois par lancement, y part encore).
  - **Journal de l'iPhone** : `console.log` JS (`[HL] <n°> <morceau>/<total>
    <json>`, JSON découpé par 800 caractères, le journal système coupant une
    ligne vers 1 000). Lecture, iPhone branché en USB : `idevicesyslog -m
    "[HL]"`. Pas de `NSLog` natif : iOS 26 le masque (`<private>`) en release.
  - ⚠️ `dropped`/`hitches`/`worstMs` lisent l'heure des images du fil
    principal : un fil occupé 17 à 33 ms (UNE image perdue) ne la décale
    pas, ils ne voient que les retards de 2 images et plus. `mainBusy`
    (`[ms, durée ms, offsetY]`, occupations > 8 ms, commit compris),
    `mainBusyLong`, `mainBusyMaxMs` mesurent l'occupation réelle.
  - **Mouvement** : `stalls` (image immobile en plein mouvement), `jumps`
    (saut) et `motionAt`. Pour les 3 premiers gestes : `motion` (déplacement
    par image, pt), `fingerUpFrame` (début de l'élan) et `events`
    (`[ms, quoi, offsetY]` : `cfgN` rangée configurée (`n` = cellule neuve),
    `inNdD` / `outN` entrée / sortie d'écran de la rangée N de design D (`n` =
    premier affichage de la cellule), `revealN` fondu d'une
    boutique, `applyN` pose de rangées, `banner` avance auto, `leftTop`,
    `up` doigt levé, `pfN` préchargement de N rangées ; suffixe `/ms` = coût
    de l'étape sur le fil principal, la mise en page d'une rangée entrante
    étant avancée dans `willDisplay` pour être chronométrée).
    Rapport : `rowCells` / `cardCells` (cellules créées depuis le lancement),
    `viewH`.
  - **Sonde ÉCRAN retirée** (calque Metal d'un pixel, `presentedTime`) : son
    démarrage au début du geste faisait perdre UNE image juste après le
    lâcher du doigt (scrolls 2-3). Builds 61-62 : ces pertes tombaient à
    85-120 ms du début du geste, fil principal libre, et disparaissaient
    quand la sonde démarrait dès le doigt posé ; retirer une famille
    d'éléments des rangées (coins, textes, photos, effets) n'y changeait
    rien. Les envois Sentry de la sonde, eux, n'étaient pas en cause.
- **Préchauffage des rangées (`HLPreheater`, `PREHEAT_SCREENS` dans
  `NativeHomeList.tsx`, OTA, `0` = coupé)** : cause des micro-pauses des
  premiers scrolls (journal du 27/09) = la PREMIÈRE apparition des boutiques 2
  à 5. Chaque pic du fil principal (19-22 ms) tombe sur `in2d5n` … `in5d5n` :
  une cellule neuve crée sa liste de cartes et ses cartes (10-16 ms). Dès la
  boutique 6, UIKit recycle (1-2 ms). Ni les squelettes de fin de page (posés
  avec la 1re page, arrivées de page à 1,5-6 ms, jamais sur un pic) ni le
  nombre de menus n'y sont pour rien : la troncature à 2-3 menus (OTA) n'a rien
  changé, elle est retirée. Remède : après le fondu de la 1re boutique, la
  liste est allongée PAR LE BAS (sous le bord, masqué par `clipsToBounds`),
  une rangée de plus toutes les 30 ms, jusqu'à `PREHEAT_SCREENS` écrans sous
  l'écran, puis reprend sa taille : les cellules créées vont dans la réserve
  de UIKit. Le haut ne bouge pas ; bords (`onEdgeChange`) et fetch lisent la
  hauteur VISIBLE (`bounds` de la vue hôte), jamais celle de la liste. Le
  premier geste l'interrompt. Rapport `kind: "preheat"` (`end` : `done` /
  `drag` / `moving`, `stepsMs`, `restoreMs`, `newRowCells`, `newCardCells`) ;
  au scroll, `in2d5` SANS `n` = rangée préchauffée.
- **Défilement auto de la bannière COUPÉ (`BANNER_AUTOPLAY = false`, OTA)** :
  seul le doigt la fait défiler. Idem sur la FlashList (`AUTOPLAY_ENABLED =
  false` dans `useBannerLoop`) : aucun défilement auto nulle part. Cause de la
  micro-pause du 1er scroll (build 60 : disparue). Tag `bannerAutoplay`.
- **Barres floutées v4/v5 (`CARD_BLUR_MODE`, OTA)** : `baked` (défaut) floute
  la photo de la carte UNE fois (64 px, CoreImage logiciel, hors fil de
  l'écran, cache par URL) et l'affiche comme une image calée sur la photo ;
  `live` = `UIVisualEffectView`, recalculé par iOS à chaque image, suspect de
  la double micro-pause du 1er scroll (la 2e boutique, design 4, est la
  première à en porter). Rapports : tag `blur`, `bakes`, `bakeMaxMs`.

- **Repli automatique** : `isHomeListAvailable` est faux sur une build qui
  n'embarque pas le module (iOS ou Android) ; le home garde alors sa FlashList.
- **Aucune règle métier en Swift** : `NativeHomeList.tsx` envoie des lignes
  déjà prêtes (prix formaté, heure de livraison recalculée chaque minute,
  frais, images de secours résolues en URL). Le Swift ne fait qu'afficher.
- **Boutiques par `updateRows`, JAMAIS par une prop** : une prop renvoyait
  toute la liste à chaque page, décodée par Expo sur le fil de l'écran
  (≈ 1 ms par boutique déjà chargée : accroc de 165 ms à 147 boutiques, mesuré
  en test volume). `updateRows({start, rows, total, hasMore, ghostCount,
  footerText, footerIsEmpty})` n'envoie que les rangées à partir de la
  première qui diffère, décodées sur le fil JS. Une rangée inchangée garde sa
  référence (`rowFor`, cache par boutique + heure de livraison), donc une page
  ajoutée n'envoie que ses boutiques. L'état de fin de liste voyage dans le
  même appel que les rangées qu'il encadre. Sonde : `patchRows` / `patchMs`
  dans le rapport `apply`.
- **Arrivée synchronisée** : `loading` (dans `updateRows`) affiche des
  squelettes tant que la première page manque. Côté natif, `listLoading` vaut
  VRAI par défaut : la bannière (prop) arrive avant le premier `updateRows`, et
  la porte commune bannière + première boutique reste fermée tant que la liste
  charge. Sans ça, la bannière sortait seule, avant les boutiques.
- **Taille de page et préchargement pilotés par le serveur** (table
  `settings_client` du backend, sans build ni OTA) : la première page de
  `GET /fastFood/all` renvoie `clientSettings` (`homePageSize`,
  `homePrefetchDistance`). `FastFoodContext` l'applique aux pages SUIVANTES
  (`homeSettings`) et le garde (AsyncStorage) : la première page du lancement
  d'après part avec. Valeur de secours (premier lancement, clé absente ou
  invalide) : `HOME_CLIENT_SETTINGS_FALLBACK` (10 boutiques, 1200 px), dans
  `utils/homeClientSettings.ts`. Taille plafonnée à 50 (`MAX_SERVER_LIMIT`).
- **Taille du logo d'en-tête (`shopAvatarSize`, OTA)** : `SHOP_AVATAR_SIZE` de
  `item/config.ts` (45, bornes natives 24 à 96), seule valeur à changer ; lue par
  les listes natives iOS / Android et par `MerchantHeader`. Hauteur d'en-tête =
  max(logo, 40) + 8 : sous 40, ce sont les textes qui la fixent. Une build
  antérieure à cette prop l'ignore et garde 64.
- **Design des cartes (`homeDesign`, OTA)** : `HOME_DESIGN` de `item/config.ts`
  (`"actuel"` | `"aere"`) part en prop ; lu au montage avant les cellules
  (`HLDesign.aere`, iOS et Android), donc appliqué au lancement suivant une
  OTA. Les libellés aérés (stock, jauge 0-1, « gratuite », délai, note
  « 4.5/5 ») sont calculés en JS par `aere/labels.ts` et envoyés dans chaque
  menu : le natif n'a aucune règle. Une build antérieure ignore ces champs et
  garde le design actuel.
- **« Nouveau » sur la carte 7** (home, grille, tabs catégorie) : plat sans avis =
  étoile seule à droite du nom et « Nouveau » après le stock, en bas de la photo
  (« 20 plats dispo · Nouveau ») ; dès le premier avis, « Nouveau » disparaît et la
  note passe à droite de l'étoile. Stock bas, épuisé ou > 999 : pas de « Nouveau »
  (la ligne fait 130 px). Tout en JS (`stockPartsV7`, `ratingTextV7`), aucune build.
  Cartes 4 et 5 : « Nouveau » reste à côté de l'étoile.
- **Réglages ajustables par OTA** : `ICON_ROLES` (rôle lu par le Swift -> nom
  Ionicons) et `FONTS` (nom PostScript par graisse, `null` = police système) :
  le Swift ne fixe ni icône ni police.
- **Aucun verrou de scroll** : ni `insertLock`, ni HOLD, ni `PageRevealGate`.
  Remplir un fantôme ou ajouter des rangées hors écran ne coûte presque rien
  en UIKit (reconfiguration d'une cellule existante), le défilement continue
  pendant le chargement comme pendant l'insertion.
- **Fantômes** : `ghostCount` (= `homeSettings.pageSize`) rangées squelettes en fin de
  liste ; la vraie boutique du même rang reconfigure la même cellule. Le fetch
  (`onEndReached`) part quand le premier fantôme est à `prefetchDistance` de
  l'écran, re-armé à chaque page arrivée.
- **Révélation** : même règle que `ShopRevealContext` (avatar + cartes
  visibles attendus ensemble, fondu 220 ms, bannière avec la boutique 0) ;
  boutique déjà vue ou images déjà en mémoire = affichage direct.
- **Design** : toutes les cotes viennent des styles RN (`HLTheme.swift`) ;
  un changement de design se fait des deux côtés tant que les deux listes
  coexistent.

## Liste NATIVE Android (`feature/home-liste-native-android`, test)

Même contrat JS que l'iOS (`index.ts`, `NativeHomeList.tsx` inchangé), même
comportement, cotes reprises de `HLTheme.swift` (dp = points iOS).

```
modules/home-list/android/
├── build.gradle                    # react-android, expo-image (Glide en api), recyclerview, swiperefreshlayout
└── src/main/java/com/rauval/yaammoo/homelist/
    ├── HomeListModule.kt           # Props, evenements, updateRows (decode hors fil ecran), scrollToTop
    ├── HomeListView.kt             # RecyclerView + SwipeRefreshLayout, DiffUtil (identite = position + design), fetch, bords
    ├── HLRevealGate.kt             # Révélation : porte bannière + 1re boutique, `reset` / `pump` (retour sur « Tout »)
    ├── HLListAdapter.kt            # Elements (banniere, rangee, pied), types de vue, pied de liste
    ├── HLShopRowView.kt            # Rangee : en-tete + RecyclerView horizontal de cartes, revelation groupee (8 s max)
    ├── HLMenuCardView.kt           # Carte 7/4/5 + ItemMeta + squelettes
    ├── HLMerchantHeaderView.kt · HLCardBottoms.kt · HLBannerView.kt
    ├── HLAere.kt                   # Design aere (prop `homeDesign`), copie de HLAere.swift
    ├── HLViews.kt                  # HLBox (mise en page manuelle), HLLabel (texte dessine), squelettes, degrade
    ├── HLText.kt                   # Fragments de texte (polices, couleurs, icones Ionicons, espaces)
    ├── HLImage.kt                  # Glide (meme moteur qu'expo-image), photo floutee d'avance des barres v4/v5
    ├── HLPreheater.kt · HLPerfMonitor.kt · HLModels.kt · HLTheme.kt
```

- **Micro-pause des premières boutiques traitée dès le départ** (leçon iOS) :
  `HLPreheater` crée au repos, après le fondu de la 1re boutique, une rangée
  par rangée sous l'écran (jusqu'à `PREHEAT_SCREENS` écrans), la met en page
  avec ses cartes, puis la dépose dans la réserve du RecyclerView
  (`putRecycledView`). Pas d'astuce de cadre allongé comme sur iOS. Le premier
  geste l'interrompt.
- **Réserves** : une par design de rangée (8), et UNE commune à toutes les
  cartes (`cardPool`, 24 par design) ; `initialPrefetchItemCount = 4` sur la
  liste de cartes (préchargement imbriqué du GapWorker). Hauteurs fixes.
- **Aucune mise en page remontée à la liste** : `HLBox` pose ses enfants à
  des cadres fixes (équivalent `layoutSubviews`) et se repose seule quand son
  contenu change ; `HLLabel` dessine son texte sans `TextView` ; `HLImageView`
  n'appelle pas `requestLayout` à l'arrivée d'une image.
- **Barres floutées v4/v5** : toujours `baked` (photo réduite à 64 px, floutée
  par une transformation Glide, en cache). `cardBlurMode` est ignoré.
- **Révélation sans squelette** si les images sont en mémoire : Glide répond
  pendant la demande même (mêmes options que l'image affichée).
- **Images de secours** : en release, un asset RN résolu est un nom de
  ressource ; `HLImage.model` le charge par identifiant (`load(Int)`).
- **Sonde** (`HLPerfMonitor`, builds de test : débogable ou installée hors
  Play Store) : mêmes rapports que l'iOS (`scroll`, `apply`, `preheat`),
  `mainBusy` mesuré sur les messages du fil principal. Lecture :
  `adb logcat -s ReactNativeJS | grep "\[HL\]"`. Événement Android en plus :
  `new<design>/<ms>` = rangée créée pendant le scroll (non préchauffée).
- ⚠️ **Build** : module natif, donc build EAS (profil dev) avant tout test ;
  une OTA seule ne l'embarque pas (repli FlashList).

---

## Raccourcis de quantité et boutiques relais (liste native)

- **Raccourcis x2 / x3** (`utils/quantityShortcuts.ts`, décision du 22/12/2026) :
  une rangée qui a moins de plats que de cartes visibles (3 sur téléphone, 4
  dès 600 px de large) est complétée par des cartes « Plat x2 », « Plat x3 »…
  du PREMIER plat (prix affiché × quantité, indicatif). Id de carte
  `<menuId>__x<qté>` ; `handleMenuPress` retrouve le plat et ajoute
  `presetQuantity` au menu, que `useCheckout` applique à l'ouverture. Extras et
  boissons restent comptés une fois. Pas de raccourci en grille catégorie ni
  au-delà du stock connu du plat. Tout en JS : aucune build.
- **Boutique relais** (`relayShop`) : l'alias est le nom de la boutique (posé
  par le serveur) ; l'en-tête affiche « Ouvert · Restaurant partenaire · 1,2 km »
  via le champ `distance` (texte JS).

## Pagination (objectif 500 boutiques)

Le home chargeait **tout** le catalogue en un appel. À 500 boutiques c'est
plusieurs Mo de JSON avant le premier pixel, et 501 requêtes SQL côté backend.

### Contrat backend

`GET /fastFood/all` — pagination **opt-in** :

| Paramètre | Effet |
|---|---|
| *(aucun)* | Catalogue complet, réponse `data: []`. **Comportement historique conservé** — les apps déjà installées en dépendent. |
| `limit` | Active la pagination (plafonné à 50). Ajoute `nextCursor` à la réponse. |
| `cursor` | Page suivante. Sa **présence** signifie « pas la première page » → `banners: []`. |
| `q` | Recherche par nom, résolue en base. |

`nextCursor: null` = fin de liste.

### Pourquoi un curseur et pas `?page=2`

Avec un offset, créer une boutique décale toutes les suivantes : la page 2
renverrait un élément déjà affiché, ou en **sauterait** un définitivement. Le
curseur dit « ce qui suit CET élément-là » — insensible aux insertions.

Le curseur encode `(created_at, id)` en base64url. `id` est indispensable :
sans lui, deux boutiques créées à la même seconde rendraient le curseur ambigu.

### Tri

`created_at DESC, id DESC`. Conséquence voulue : **une nouvelle boutique arrive
toujours en tête, jamais au milieu** — rien ne se décale sous les yeux de
l'utilisateur pendant qu'il lit.

> ⚠️ `repos.fastfoods.getAll()` n'avait **aucun `ORDER BY`** : l'ordre venait de
> Postgres, non garanti stable. Un curseur l'exige, d'où le tri explicite dans
> `getPage()`.

### Boutiques sans plat

Le service écarte les boutiques sans menu **après** la requête. Une page de 10
pouvait donc n'en rendre que 2 — voire 0, et le home paraissait vide alors qu'il
restait des boutiques. `getPage()` utilise donc une jointure **interne**
(`menus!inner(id)`) : la base ne rend que des boutiques affichables.

Cette jointure produit une ligne par menu ; le repo déduplique par id **avant**
de découper la page, sinon `limit` compterait des menus, pas des boutiques.

---

## Distance des boutiques

`GET /fastFood/all` renvoie `distanceKm` par boutique (utilisateur → boutique,
calculé par le backend depuis la dernière position connue de l'utilisateur et
la position posée par la boutique ; `null` si l'une manque). Voir
`BACKEND/architecture/geolocation.md`.

- **Affichage** : après « Ouvert », en gris (`Ouvert · 1,2 km`), formaté par
  `src/utils/formatDistance.ts` (« 850 m », « 1,2 km », « 12 km ») ; rien si
  `null`.
- FlashList : prop `distanceKm` de `MerchantHeader`, passée par Design4/5/7
  (les designs du cycle). Liste native : champ `distance` (déjà formaté) de
  `HomeListRow`, rendu par `HLMerchantHeaderView` (iOS et Android) ; une build
  native antérieure l'ignore.
- **Pas de tri par distance** : l'ordre reste celui du curseur
  (`created_at DESC`), la distance est seulement affichée.

## Livraison dans l'en-tête boutique (design aéré)

Sous la note, alignée à droite : « Livraison 13h 14h 15h » (jusqu'à 3
prochains créneaux **périodiques** du jour, `orderLeadTime` compris ; le plus
proche en accent, les suivants en gris ; plus aucun aujourd'hui → le seul
premier créneau de demain),
« Livraison express » si la boutique n'a que de l'express, rien sans livraison.

- Calcul unique en JS : `getShopDeliveryLabel` / `useShopDeliveryLabel`
  (`utils/deliveryUtils.ts`), recalculé chaque minute et au retour au premier
  plan. Créneaux : `deliveryHours[]` au nouveau format (`periodic`, `express`
  par heure) ; ancien format `string[]` = créneaux périodiques.
- ⚠️ Le backend ne sert le nouveau format qu'avec `x-app-version` ≥ 1.0.1
  (posé par `setupHttp`) : un appel sans cet en-tête (curl, navigateur) reçoit
  des heures seules, sans express. Voir `BACKEND/architecture/merchants.md`.
- FlashList : props `deliveryHours` / `orderLeadTime` de `MerchantHeader`
  (Design4/5/7). Liste native : champ `deliveryLabel` (« 13h 14h 15h » séparés par une espace / « express »,
  "" = rien) de `HomeListRow`, rendu par `HLMerchantHeaderView` (iOS et
  Android) ; une build native antérieure l'ignore.

### Durée de livraison (en-tête boutique)

`MerchantHeader` affiche « · N min » après la distance : la durée la plus courte
des zones de la boutique (`shortestDeliveryMinutes`, `deliveryUtils.ts`,
périodique et express). Rien si aucune zone n'a de durée. Durée par zone dans
l'overlay Période : `todo/user/ui-update/duree-par-zone-overlay-periode.md`.

## Prix de livraison sur les cartes

- `shopDeliveryFeeLabel(ff)` (`utils/shopDeliveryFee.ts`), passé par chaque `DesignN`
  à `DesignItem` (`deliveryFeeLabel`), et calculé par `NativeHomeList.toRow` pour la liste native.
- Offre active (`deliveryOffer.active`, backend) → « gratuite » ; sinon le tarif le moins
  cher de `deliveryHours[].periodicZones` et `expressZones` ; aucune zone → rien.
- Le backend sert dans ces champs les zones du régime actif (plateforme ou marchand) :
  l'app ne lit jamais `platform*`.

## Recherche — SERVEUR, pas locale

`searchQuery` déclenche un fetch debouncé (350 ms) avec `?q=`, qui repart de la
première page.

> ⚠️ Le filtre par nom a été **retiré** de `useFastFoods`. Filtrer localement ne
> verrait que les pages déjà chargées : une boutique du fond du catalogue serait
> introuvable alors qu'elle existe. Régression silencieuse — c'est le piège
> principal de ce chantier.

`useFastFoods` ne garde qu'un filtre : les boutiques **sans plat**, pour celles
arrivées par socket dont le payload peut ne pas porter de menus.

## Tabs catégorie — liste SÉPARÉE de « Tout »

Tabs : Tout / Poulet / Burger / Pizza / Autre (alignés sur les suggestions de la
sheet menu). `selectedCategory` (FastFoodContext) n'est plus qu'un état
d'affichage : **« Tout » ne porte aucun filtre** et n'est jamais vidé, rechargé ni
bloqué par un changement de tab (il reste monté sous la liste catégorie).

**Loader puis squelettes, sur TOUS les tabs** (« Tout » : `hooks/useToutLoader.ts` ;
tab catégorie : `category/useCategoryLoader.ts` + `CategoryLoadingScreen`, copie R16) :
- Pendant une requête (premier chargement, ville, compte, changement de tab, retour
  sur « Tout ») : loader « Recherche des meilleurs plats… » PAR-DESSUS la liste,
  qui reste montée dessous et s'y prépare sans être vue (« Tout » : squelettes +
  `resetReveal()`, liste en haut ; tab catégorie : grille à opacité 0 tant que le
  loader est là).
- ⚠️ **Un appel natif fait dans un effet part AVANT que React pose son rendu à
  l'écran** : le natif l'applique une image plus tôt. Vu image par image (vidéo) :
  en-tête encore sur l'ancien onglet, liste en squelettes, puis le loader = flash.
  Donc : « Tout » envoie le passage en squelettes (`loading` + liste vide) et
  `resetReveal` via `src/utils/afterPaint.ts` (loader déjà à l'écran) ; la grille
  catégorie envoie ses squelettes de première page de la même façon
  (`afterPaint`, `NativeCategoryList`). Ne RIEN envoyer laissait l'ancien tab
  sous le loader : il réapparaissait une image au départ du loader (vu sur
  Poulet / Autre).
- **Au moins une boutique / un plat** : le loader part, squelettes puis sortie en
  fondu **du haut vers le bas** (« Tout » : `holdReveal` iOS / `HLRevealGate.holding`
  Android, `pump` ; au retour d'un tab, squelettes 500 ms d'abord, les images étant
  en mémoire ; tab catégorie : `revealHold` natif).
- **Aucune boutique / aucun plat** : la page vide est posée SOUS le loader, qui part
  350 ms après. **Aucun squelette ne se montre** (c'était le double flash : la liste
  native montait ou repassait en squelettes avant de recevoir la page vide).
- Pull-to-refresh et rechargements d'arrière-plan : ni loader ni squelettes.
- ⚠️ `resetReveal` exige un build EAS ; une build antérieure (OTA) remonte seulement
  en haut : affichage direct, sans fondu.

> ⚠️ Avant : un `?category=` sur les requêtes de « Tout » + rechargement à chaque
> tab. Une page suivante en vol au changement de tab était jetée SANS libérer
> `pendingPageRef` / `loadingMore` : la pagination de « Tout » restait bloquée
> (squelettes figés en bas de liste). Et la liste native partagée gardait
> `revealedShops` : au 2e passage sur un tab, plus d'attente avant le fondu (flash).

```
src/features/restaurants/category/
├── categoryApi.ts           # Tab -> `?category=<nom>` / `?categoryNot=Poulet,Burger,Pizza` (« Autre »)
├── useCategoryFeed.ts       # Requêtes + pagination PROPRES (`GET /fastFood/all?category=`), état par clé tab|ville|compte
├── dishGrid.ts              # Plats regroupés par N (`dishesPerRow`), plat = menu + SA boutique ; repli `toLegacyGridRows`
├── categoryRows.ts          # Rangées -> records natifs (prix, libellés aérés, image de secours), cache par liste
├── NativeCategoryList.tsx   # Pont JS de la liste native catégorie (copie dédiée R16 de NativeHomeList)
├── CategoryListFallback.tsx # Repli : build sans liste catégorie (instance à part de NativeHomeList, recréée par tab) ou sans liste native (FlashList)
├── CategoryLoadingScreen.tsx # Loader du tab par-dessus sa liste (copie de HomeLoadingScreen, R16)
├── useCategoryLoader.ts    # Loader pendant la 1re page du tab, puis squelettes seulement si ≥ 1 plat
└── CategoryHomeList.tsx     # Posée PAR-DESSUS « Tout » quand un tab est actif ; pied de liste, tap onglet Home
modules/home-list/category.ts                       # `CategoryListView`, `isCategoryListAvailable`
modules/home-list/ios/category/                     # CategoryListModule, HLCategoryListView, RowCell, CardCell, BannerCell, Models
modules/home-list/android/.../homelist/category/    # mêmes fichiers (Kotlin)
```

- **Données** : `useCategoryFeed(category)` — clé `tab|ville|compte` ; au rendu où
  la clé change, l'ancien tab n'est déjà plus servi. `genRef` ignore les réponses
  d'un tab précédent et libère tout de suite leurs verrous. Pull-to-refresh : contenu
  gardé jusqu'à la réponse. Grille : N = cartes entières à l'écran + 1 qui dépasse,
  max 4 (390 dp → 3).
- **Liste native dédiée** (`CategoryList`, module Expo distinct de `HomeList` dans
  le même dossier, utilitaires sans état partagés : `HLImage`, squelettes, textes,
  couleurs) : bannière + rangées de cartes V7 aérées (150 × 190), sans en-tête.
- **Révélation, à CHAQUE changement de tab** (`feedKey`) : bannière ET rangées
  repassent en squelette, liste en haut ; porte ouverte quand bannière + 1re rangée
  sont prêtes, puis `revealHold` (500 ms) ; ensuite les rangées sortent **dans
  l'ordre, du haut vers le bas** (une rangée prête attend celle du dessus, une rangée
  passée au-dessus de l'écran ne bloque pas). Retour par le scroll sur le même tab :
  affichage direct.
- **Appui** : `onMenuPress { rowId, dishId }` → `dishToMenu` (livraison de la
  boutique du plat).
- **Statistiques** : impressions de « Tout » en pause pendant un tab (`setShopImpressionsPaused`).
- ⚠️ **Build** : la liste native catégorie exige un build EAS. Une build antérieure
  (OTA) prend `CategoryListFallback` : données séparées aussi, mais rendu par une
  instance à part de l'ancienne liste (grille `HL_GRID` = 8).

---

## FastFoodContext — API

Le provider n'est qu'un assemblage : pagination, requêtes, injection socket et
réglages serveur vivent dans quatre hooks (`hooks/useFastFood*`, voir
« Fichiers »), sans changement de comportement. Les hooks renvoient des refs
et des setters stables : `fetchPage` et `refreshLoadedSilently` gardent la
même identité à chaque rendu (sinon l'effet d'identité relancerait la première
page), et la `value` reste mémoïsée.

| Clé | Rôle |
|---|---|
| `fastFoods` | Boutiques chargées (pages cumulées). |
| `loading` | Première page / refresh / recherche. ⚠️ PAS pour une première page relancée en arrière-plan après une réponse déjà affichée (session restaurée, retour du réseau) : `fetchPage(cursor, q, quiet)`. Sans boutique, le loader plein écran revenait sur la page vide (flash au lancement / au premier retour sur « Tout »). |
| `loadingMore` | Page suivante uniquement. |
| `hasMore` | `false` quand tout est chargé. |
| `loadMore()` | Page suivante. Sans effet si déjà en cours ou fin atteinte. |
| `refresh()` | Repart de la première page (pull-to-refresh). ⚠️ Le home affiche `loading && !refreshing` (`shownLoading`, `app/(tabs)/index.tsx`) : pendant un pull-to-refresh, la page reste telle quelle jusqu'à la réponse (sinon une page sans boutique passait au loader plein écran et aux squelettes : flash). |
| `refreshLoadedSilently()` | ⚠️ Met à jour les boutiques **déjà chargées** sans loader ni troncature — position de scroll préservée. Appelé par le catch-up socket, jamais par un geste utilisateur. Enchaîne les pages par curseur jusqu'à couvrir tout ce qui est affiché — ⚠️ `limit` est plafonné à 50 par le backend, qui rabote **silencieusement** : une seule requête laisserait les boutiques au-delà du 50e avec leurs anciens prix. Une boutique absente de la réponse est conservée. `designIndex` est recalculé à la position, sinon une boutique changerait d'apparence. Détail : [socket-events-client.md](./socket-events-client.md). |
| `resetToFirstPage()` | Tronque la liste à la première page, **sans requête**. Appelé au retour en haut du home. Éteint aussi `loadingMore` et invalide la page en vol. |
| `notifyUserScroll()` | Signale un scroll réel : lève le verrou posé par la troncature. Appelé par l'écran sur `onScroll`. |
| `cancelPendingLoadMore()` | Invalide une page en vol **sans tronquer**. Appelé au début d'une remontée. |
| `hasLoadedOnce` | `true` après le 1er fetch (succès, vide ou erreur). Ne pilote plus la navigation. |
| `useActivateFastFoods()` | Contexte séparé, valeur stable. Appelé par `app/(tabs)/_layout.tsx` à l'arrivée dans le home : **aucun `GET /fastFood/all` ne part avant** (ni sous le splash, ni sur l'écran d'accueil). Définitif pour la session. |
| `searchQuery` · `selectedCategory` | Filtres (recherche serveur ; catégorie filtrée côté serveur). |
| `appleReviewMode` · `banners` | Portés par la réponse. |
| `upsert*FromSocket` · `applyDeliveryOffer` · `clearDeliveryOfferForBonus` | Injection socket, sans refetch. |

### Garde-fous

- **Login invité → connecté : pas de rechargement.** ⚠️ Le passage `uid`
  `undefined → uid` (login via la sheet d'auth, home déjà affichée) ne vide
  plus la liste et ne relance plus la première page : ça allumait le loader
  plein écran → page blanche brève au login. `useResetOnUserChange` est ignoré
  dans ce cas et l'effet d'identité (`fetchedUidRef`) appelle
  `refreshLoadedSilently()` : les boutiques affichées sont mises à jour sur
  place (`deliveryOffer` du compte, `appleReviewMode`), scroll conservé.
  Logout et changement de compte gardent le reset complet (offres du compte
  précédent à effacer). Liste vide au login (écran d'erreur) → fetch normal.

- **`runIdRef`** : une réponse dont le numéro n'est plus le dernier est ignorée.
  Sans ça, une recherche lente écraserait une frappe plus récente.
- **`resetLockRef` — verrou levé au GESTE, pas au chrono.** Après un
  `resetToFirstPage()`, la liste raccourcit : sa fin remonte sous le viewport et
  `onEndReached` repart **tout seul**, sans geste de l'utilisateur. C'est cette
  demande-là qu'il faut refuser, sinon on recharge la page qu'on vient de retirer
  → on retronque : **boucle de pagination infinie**, ~120 ms le tour. Le verrou
  tombe au premier `onScroll` réel (`notifyUserScroll`, appelé par l'écran).

  > ⚠️ C'était un **cooldown de 800 ms** (`RESET_COOLDOWN_MS`), avec report de la
  > demande refusée (`deferredLoadRef`). Un délai fixe est une devinette : il
  > refusait aussi les demandes **légitimes**. Avec des pages de 3, le bas de
  > liste est atteint en ~300 ms, donc quasi toujours dans la fenêtre. Ne pas
  > réintroduire de délai : on distingue le rebond automatique du geste réel.

- **Effets de bord HORS de l'updater `setFastFoods`.** ⚠️ `resetToFirstPage()`
  posait son verrou, son curseur et son `clearTimeout` **à l'intérieur** de
  l'updater. Un updater n'est pas garanti exécuté une seule fois : React le
  rejoue (StrictMode, rendu concurrent, re-rendu déclenché par un contexte
  voisin — fréquent sur ce home, cf. « références stables »). Une simple
  notification entrante reposait donc le verrou **après coup** et gelait la
  pagination : le loader restait figé et la page suivante n'arrivait jamais.
  L'updater doit rester **pur** ; la garde de longueur se lit via
  `fastFoodsLenRef`.

- **`resetSeqRef` — invalidation des réponses en vol.** `resetToFirstPage()`
  n'annule pas un `loadMore` déjà parti. Sa réponse arrivait après la troncature
  et concaténait sa page aux boutiques conservées : on **ré-ajoutait exactement
  ce qu'on venait de retirer**, et `cursorRef` (remis à la fin de la première
  page) était écrasé par le curseur de cette réponse. Chaque reset incrémente
  donc un compteur, capturé au départ de la requête et comparé à l'arrivée
  **avant toute écriture**. Un enchaînement rapide haut/bas incrémente autant de
  fois : toute réponse antérieure au dernier reset est écartée.

- **Le loader s'éteint au reset, pas à la réponse.** `resetToFirstPage()` fait
  `setLoadingMore(false)` immédiatement — sinon le spinner restait animé en bas
  d'une liste qu'on vient de tronquer, alors que plus rien ne sera ajouté. En
  contrepartie, une réponse devenue caduque ne touche **plus** à `loadingMore`
  dans son `finally` : un `loadMore` légitime a pu repartir depuis, et l'éteindre
  masquerait *ce* chargement-là.

- **`cancelPendingLoadMore()` — invalider dès le DÉBUT de la remontée.** ⚠️ Le
  reset seul est trop tardif : sur le tap Home il n'intervient qu'après les
  450 ms d'animation. Une page en vol arrivait **pendant** la remontée et faisait
  monter ses cellules (~100 ms de commit natif chacune, voir « Performance du
  montage »), bloquant le thread JS au moment précis où l'animation de scroll
  doit tourner — d'où la pause et le saut ressentis. L'écran appelle donc cette
  fonction **avant** `scrollToOffset`, et au scroll manuel dès une remontée de
  plus de 24 px (`lastOffsetRef`). Contrepartie assumée : un simple recul de
  l'utilisateur sacrifie la requête en cours, qui repartira à la redescente.
- **`firstPageCursorRef`** : curseur rendu par la première page, conservé pour
  que `resetToFirstPage()` reparte exactement de sa fin — sinon `loadMore`
  rechargerait des boutiques déjà affichées.
- **Dédup par id** au `loadMore` : un `newFastfood` reçu par socket pendant le
  chargement peut avoir déjà inséré une boutique de cette page.
- **`upsertFastFoodFromSocket` insère en TÊTE** (`[normalized, ...prev]`).
  L'ajout en fin plaçait la boutique au milieu d'une liste paginée, à un endroit
  arbitraire, et elle disparaissait au refresh suivant.
- **Écran de chargement plein** : gardé par `!searchQuery`. Une recherche sans
  résultat vide la liste ; sans cette garde l'écran plein masquerait la barre de
  recherche, empêchant l'utilisateur de corriger sa saisie.
- **Écran d'erreur réseau** (`error && !fastFoods.length && !loading`) : remplace
  TOUTE la page par un message centré + bouton « Réessayer » (`refresh`). Ni
  header ni liste : il n'y a aucune donnée à montrer, et un contenu partiel
  donnerait l'impression d'une page cassée plutôt que d'un réseau indisponible.
  ⚠️ L'ancienne bannière promo statique (« Get 50% Off ») a été **supprimée** :
  image locale donc peinte instantanément, elle s'affichait avant les vraies
  bannières — un clignotement à chaque ouverture du home. Sans bannière,
  `HeroBanner` ne rend plus rien.

---

## Images

**Pas de préchargement.** `prefetchHomeImages` a été supprimé : il dupliquait le
chargement déjà fait par les cartes, qui montent leur `<Image>` **dès le premier
rendu**, caché derrière le squelette. Une version antérieure attendait la fin
d'un `Image.prefetch` puis un re-render : les cartes accusaient un retard visible
sur la bannière, qui monte son image directement.

### Révélation groupée par boutique

`ShopRevealContext` — un `ShopRevealProvider` **par boutique**, posé par
`DesignRouter`. Le `MerchantHeader` et tous les `DesignItem` de la rangée
s'inscrivent (`register(uri)`) puis signalent (`resolve(uri)`), et lisent le même
`ready` : la boutique se révèle **d'un bloc**.

- ⚠️ Sans lui, chaque carte levait son squelette dès que **son** image arrivait :
  la rangée se remplissait carte par carte, et l'avatar du header sortait encore
  à un autre moment — la boutique apparaissait en morceaux.
- **Inscription pendant le rendu**, pas dans un effet : les effets s'exécutent
  après le rendu initial, donc après la fermeture de la fenêtre d'inscription.
- **Fenêtre d'inscription** (`sealedRef`) : sans elle, le premier `onLoad` arrivé
  avant l'inscription des cartes suivantes trouvait un set vide et révélait la
  boutique alors que des images étaient encore en route.
- **Comptage par URL** : une même URL sur deux cartes ne doit être attendue
  qu'une fois. Garde-fou `MAX_WAIT_MS` (8 s) contre une image qui ne répond ni
  par `onLoad` ni par `onError`.
- Hors provider, `useShopReveal()` renvoie `null` et chaque composant retombe sur
  son chargement individuel (même mécanique, groupe d'un seul membre).

### Synchro au pixel — `revealAnim`

`ready` fait basculer tout le groupe dans le **même rendu React**, mais pas à la
**même frame peinte** : l'avatar, chaque carte et leurs images sont des instances
natives distinctes, chacune avec son propre passage de composition. `onLoad`
d'expo-image dit « décodée », pas « affichée ». D'où un décalage résiduel de
quelques frames — invisible à l'œil nu, net au ralenti, et différent à chaque
ouverture.

> ⚠️ Deux approches ont été essayées et **retirées** parce qu'elles restaient
> probabilistes : un `requestAnimationFrame` par composant (callbacks
> indépendants, aucune raison de tomber ensemble) puis un délai fixe deviné
> (`SETTLE_MS`) avant la bascule. Ne pas les réintroduire.

Le contexte expose donc **`revealAnim`**, une `Animated.Value` unique par
boutique, jouée sur le **driver natif**. Une frame d'animation met à jour toutes
les vues qui y sont liées dans la même opération du thread UI : l'opacité de
l'avatar et celle de chaque carte sont rigoureusement égales à chaque frame,
quel que soit l'instant où leur bitmap a fini de compositer. On ne synchronise
plus des événements, on partage un état.

Le squelette et le contenu réel sont montés **ensemble** le temps du fondu et se
croisent sur cette valeur (contenu `0 → 1`, squelette `1 → 0` par interpolation) :
aucun trou entre les deux. Le squelette est démonté après `REVEAL_MS` — son
animation de respiration tourne en boucle et n'a pas à survivre sous une carte
opaque.

`DesignItem` est scindé en deux : **`DesignItemCard`** (les 7 variantes de
design, qui ne connaissent rien du chargement) et **`DesignItem`**, l'enveloppe
qui porte squelette, `register`/`resolve` et fondu. C'est ce qui permet
d'envelopper les 7 variantes d'un coup au lieu de répéter la logique à chaque
retour.

### RÈGLE CENTRALE — monter le contenu AVANT le fondu, jamais au fondu

**Toute vue du groupe doit monter ses `<Image>` dès le PREMIER rendu, cachée
sous le squelette. Jamais derrière un `if (!ready) return <squelette>`.**

C'est la cause du dernier décalage, celui qui a résisté le plus longtemps, et la
seule règle à retenir si on retouche ce code.

Une opacité partagée ne suffit pas si les contenus ne sont pas dans le **même
état de préparation** quand le fondu démarre :

| | Image montée | Au démarrage du fondu |
|---|---|---|
| Bannière | dès le 1er rendu, opacité 0 | pixel déjà décodé et composité → apparaît **instantanément** |
| Cartes / avatar *(ancien code)* | seulement quand `ready` passe à vrai | doivent encore décoder puis compositer → **quelques frames de retard** |

Résultat : `revealAnim` était rigoureusement synchrone, les logs le prouvaient
(`SEAL pending=3` → 3 × `-res` → `READY`), et pourtant la bannière sortait
visiblement avant. Ce n'était pas l'animation qui décalait, c'était le contenu
qui n'était pas prêt à être peint.

> ⚠️ Le retour anticipé sur squelette paraît plus propre et plus économe — c'est
> un piège. Il déplace le montage des images au pire moment possible : celui où
> elles doivent déjà être visibles. **Ne pas le réintroduire** dans `DesignItem`
> ni dans `MerchantHeader`.

Corollaire : le squelette est un **calque au-dessus** du contenu réel, pas un
remplacement de celui-ci. Il porte l'image témoin qui signale le chargement au
groupe (même URL que la carte dessous — expo-image dédoublonne la requête).

#### Historique des tentatives ratées (ne pas refaire)

| Tentative | Pourquoi ça ne marchait pas |
|---|---|
| `requestAnimationFrame` par composant | Callbacks indépendants, aucune raison de tomber sur la même frame. |
| Délai fixe deviné (`SETTLE_MS`) avant la bascule | On parie sur la durée de composition ; ça reste probabiliste. |
| Provider d'écran incluant **2 boutiques** + bannière | La boutique 0 attendait aussi les images de la boutique 1 → latence réelle à l'arrivée sur le home. |
| Inscription des membres pendant le rendu, sans `expect` | Sous `FlatList`, le header monte dans un commit et les cellules dans le suivant : le groupe se scellait sur la seule bannière. |

**La méthode qui a trouvé la cause** : instrumenter le provider
(`SEED` / `SEAL` / `register` / `resolve` / `READY`) et lire les logs. Les
hypothèses successives ont toutes échoué ; les logs ont montré en une fois que
le groupe était correct et que le problème était ailleurs. À refaire d'emblée
en cas de nouveau symptôme de ce type.

### Bannière + boutique 0 — un groupe, déclaré à l'avance

La home pose un `ShopRevealProvider` autour de la FlatList. Y sont réunies
**la bannière et la première boutique uniquement** : `DesignRouter` n'ouvre pas
de provider pour `index === 0`, elle hérite de celui-ci.

> ⚠️ **UNE SEULE boutique dans ce groupe, jamais deux.** Avec deux, la boutique 0
> devait aussi attendre les images de la boutique 1 — c'est ce qui avait rajouté
> de la latence à l'arrivée sur le home. Ici la boutique 0 n'attend rien de plus
> qu'avant ; seule la bannière patiente, le temps de sortir avec elle.

**`expect` — la pré-inscription, et pourquoi elle est indispensable.** La home
passe au provider la liste des URLs à attendre (bannière + avatar + menus de la
boutique 0), calculée depuis les données.

> ⚠️ Sans elle, la bannière sortait **toujours en premier**. Une `FlatList` monte
> son `ListHeaderComponent` dans un commit et ses cellules dans le suivant : le
> groupe se scellait en ne connaissant que la bannière, elle se résolvait, le
> groupe partait — et la boutique 0 s'inscrivait trop tard (`register`
> court-circuité par `readyRef`). L'inscription pendant le rendu ne suffit que
> si provider et membres sont rendus **dans le même commit** — ce qui est le cas
> des providers par boutique de `DesignRouter`, pas de celui-ci.

Côté bannière, il ne reste qu'un fondu :

> ⚠️ Elle cumulait **deux fondus concurrents** : le `transition={180}` interne
> d'expo-image (non pilotable) et le `fadeOut`/`onFadedOut` du `CardSkeleton`
> (~260 ms, un `Animated` séparé). Deux timelines de durées et de départs
> différents ne peuvent pas se croiser proprement. Le `transition` a été retiré ;
> image, voile et puces suivent la valeur du groupe.

Les puces sont superposées en deux couches (`dotsLayer`, absolues) dans un
`dotsRow` de **hauteur fixe** : elles se croisent sans faire bouger la ligne.

### Squelette de la bannière

Il est monté **hors de la FlatList** du carrousel (`carouselOverlay`, une `View`
en absolu au-dessus). ⚠️ Il vivait dans les items : il n'était donc peint
qu'après le positionnement de la liste sur `initialScrollIndex` (index 15) — il
arrivait visiblement en retard alors que les cartes étaient déjà là.

Côté home, la FlatList fixe `initialNumToRender={2}` : par défaut (10) la
première passe montait la bannière **et** dix boutiques, et le squelette de la
bannière n'était peint qu'à la fin de cette passe.

Les images sont servies en WebP par le backend (`thumbnailUrl.js`), dimensions
d'origine conservées.

---

## Retour en haut — bouton Home et scroll manuel

Deux déclencheurs, même effet : remontée puis **troncature à la première page**
(`resetToFirstPage`), pour ne pas garder des dizaines de cellules montées.

- **Tap sur l'onglet Home** : écouteur `tabPress`, posé **par l'écran**
  (`hooks/useHomeListScroll.ts`) et non dans `(tabs)/_layout.tsx` — ce layout
  est partagé par les 5 onglets et n'a pas accès à la liste. Garde `isFocused()` : sans elle, taper Home depuis un autre
  onglet remonterait la liste pendant la navigation entrante.
- **Scroll manuel** : `onMomentumScrollEnd`, jamais `onScroll` — retirer des
  cellules pendant que la liste défile la ferait sauter.

> ⚠️ **`atTopRef` est obligatoire avant toute troncature.** Tronquer sans savoir
> où l'on se trouve fait remonter le bas de liste sous le viewport et déclenche
> `onEndReached` → boucle de pagination (voir `RESET_COOLDOWN_MS`). Un simple
> `setTimeout` ne suffit pas : il a été essayé et il créait la boucle.

Le pied de liste et `onEndReached` ont été **testés et mis hors de cause** dans
la boucle mount/unmount de la dernière cellule.

## Bas de liste — scroll figé pendant le chargement (`debug/home-bottom-overscroll`)

> ⚠️ Section propre à la **FlashList** (Android, ou iOS sans le module
> natif). La liste native iOS ne fige JAMAIS le scroll : voir « Liste NATIVE
> iOS » plus haut.

Arrivé en bas avec le loader de pagination visible, on pouvait continuer à tirer
vers le bas : le loader remontait et découvrait un blanc qui se lisait comme une
fin de liste. La liste est donc rendue **non défilante** (`scrollEnabled={false}`)
tant que la page suivante charge.

- **`atBottom` se calcule dans `onScroll`**, pas dans `onEndReached` : celui-ci
  se déclenche AVANT le bas (`onEndReachedThreshold`) et figerait la liste en
  plein défilement.
- **`atBottomRef` double l'état** : le `setState` n'est appelé qu'aux deux
  transitions, jamais à chaque frame — les cellules du home sont lourdes (voir
  « références stables » ci-dessous) et un setter par frame les reconstruirait
  en plein geste.
- **Le gel est libéré dès l'arrivée de la page** : la liste s'est allongée, on
  n'est plus en bas.
- **Verrou tenu jusqu'à la RÉVÉLATION, pas aux squelettes**
  (`context/PageRevealGate.tsx`). `insertLock` tombait au premier
  `onContentSizeChange`, donc dès les squelettes posés : les images se
  révélaient ensuite en plein geste (micro-pause). Désormais chaque boutique
  montée de la page insérée signale sa révélation (`PageRevealReporter` dans
  `DesignRouter`, lit `ShopRevealContext.ready`) ; le verrou et le loader tombent
  quand toutes sont révélées, fondu (`REVEAL_MS`) compris. Boutiques non montées
  (hors `drawDistance`) non attendues. Filet : `INSERT_LOCK_SAFETY_MS` porté à
  8 s (= `MAX_WAIT_MS`). ⚠️ Les layout effects des cellules passent AVANT celui
  de l'écran : le gate garde un set des cellules montées, relu par `startPage`.
- **Fantômes de la page suivante** (`utils/pagePlaceholders.ts`,
  `debug/home-squelettes-en-avance`). `GHOST_COUNT` boutiques fantômes
  (taille de page de SECOURS + de quoi remplir la zone d'échauffement de ~4000 px,
  calcul en pixels donc valable pour toute taille de page ; moins de fantomes = réserve
  de cellules trop petite, montages en plein scroll au remplissage) sont ajoutées en fin de `listData` tant que
  `hasMore`, retirées en fin de catalogue (repliées à hauteur 0, elles
  tombaient toutes dans la zone de pré-rendu : 9 montages d'un coup) ; pré-rendu élargi
  1,5 s au démarrage (`WARMUP_DRAW_DISTANCE`) pour chauffer la réserve de
  cellules : même `designIndex` que la
  position qu'occupera la vraie boutique, donc même variante et même type de
  cellule. Elles sont montées d'avance en squelette (`ShopRevealProvider`
  `hold`). Le fetch part quand elles entrent dans le champ
  (`GHOST_COUNT` × hauteur de rangée MESURÉE = hauteur du contenu / nombre
  d'items, via `listLengthRef` ; `PLACEHOLDER_FETCH_DISTANCE` seulement avant
  mesure — l'estimation fixe de 270 px, trop basse pour les designs à lignes
  sous la carte, faisait partir le fetch très tard) ; à l'arrivée, FlashList **rebind** ces
  cellules au lieu d'en monter : plus de montage à l'insertion, donc plus de
  HOLD ni d'`insertLock` (`FILL_PLACEHOLDERS` dans `hooks/useFastFoodPagination`,
  `false` = retour à l'ancien flux). `resetKey` remet le groupe à zéro au passage fantôme ↔ réel
  dans une cellule recyclée. **Clé de ligne commune** : la boutique insérée
  reprend la clé du fantôme qu'elle remplace (`listKey = placeholderKey(rang)`,
  lue en premier par `keyExtractor`) ; sans elle, FlashList déplaçait et
  re-mesurait les cellules et la page se figeait. L'`id` backend reste la clé
  de la page 1 et des boutiques insérées en tête par socket (une seule cellule
  montée, rien ne se décale) ; les mises à jour socket de menus/boutiques se
  font sur place et conservent `listKey`.
- `FOOTER_LOADER_HEIGHT` (48) est volontairement généreuse : le loader doit se
  remarquer même en scroll rapide.

> ⚠️ **Pistes écartées, ne pas les refaire.** `bounces={false}` / `contentInset`
> négatif : le défilement continuait. Reclamper depuis `onScroll` en JS : saut
> visuel au contact du bas, le doigt ayant déjà tiré au-delà quand JS réagit.

## Performance de la liste — références stables (OBLIGATOIRE)

Le home se re-rend à **chaque agitation des contextes voisins** (notifications,
auth, socket). Si quoi que ce soit d'instable descend jusqu'à la `FlatList`,
elle reconstruit toutes ses cellules visibles — des cartes lourdes (`BlurView`,
`LinearGradient`, `Svg`, ombres) — et bloque le thread JS **70 à 190 ms**. C'est
la micro-saccade ressentie au scroll.

Quatre sources ont été trouvées et corrigées ; **aucune ne doit revenir** :

| Fichier | À ne jamais refaire | Correctif en place |
|---|---|---|
| `FastFoodContext` | `value={{ ... }}` littéral | `useMemo` sur la `value` |
| `useFastFoods` | `.filter()` + `{...context}` dans le corps du hook | `useMemo` sur les deux |
| `app/(tabs)/index.tsx` | `renderItem` / `keyExtractor` inline | `useCallback` dans `hooks/useHomeListRenderers.tsx`, plus `handleMenuClickRef` (`hooks/useHomeCheckout.ts`) pour figer le handler |
| `DesignRouter` | pas de `memo` ; tableau des 6 variantes JSX instanciées | `React.memo` ; on sélectionne le **composant**, pas l'élément |

> ⚠️ `keyExtractor` ne doit **jamais** retomber sur l'index nu : une insertion en
> tête (socket) décalerait toutes les clés et remonterait la liste entière.
> Préfixe explicite : `item.id ?? \`idx-${index}\``.

**Symptôme à reconnaître** : des `re-rendu #N (xN)` qui s'incrémentent sur des
cellules **immobiles**, par vagues synchronisées sur toutes les cellules à la
fois. Vagues simultanées = c'est le parent qui se re-rend, pas les cellules.

### Performance du montage — MESURÉ, ne pas refaire

Les sondes de diagnostic (`[CELL]`, `[JS] blocage`, `[END]`, `DISABLE_FOOTER`)
ont été **retirées** une fois la mesure faite. Résultats sur appareil réel
(iPhone), stables sur plusieurs cycles :

| Cellule | `render` (JS) | `commit` (natif) |
|---|---|---|
| #3 (1re du lot) | 0 ms | 104-109 ms |
| #4 | 0 ms | 67-72 ms |
| #5 | 0 ms | 43-48 ms |

**Conclusions, chiffrées :**

- `render = 0 ms` partout : le JavaScript ne coûte rien. Tout le temps part
  dans le **commit** (création des vues natives). Alléger le JS des cartes
  n'apporterait donc rien.
- Le coût **décroît dans un même lot** (109 → 72 → 48), reproductible à
  l'identique sur iOS et Android : le premier montage paie un amorçage amorti
  par les suivants.
- ~~**Aucun lien avec le nombre de menus** : 1 menu = 81 ms, 5 menus = 50 ms.~~
  ⚠️ **DÉMENTI par une mesure ultérieure** — voir
  [home-scroll-pause.md](./home-scroll-pause.md). Cette conclusion ne vaut que
  pour de petites boutiques, où le coût d'amorçage domine. À 10-13 menus le coût
  croît bien avec le nombre de menus (67 ms à 3 menus, 392 ms à 10), car les
  rangées sont des `ScrollView` + `.map()` sans virtualisation horizontale :
  tous les menus montent, y compris hors écran à droite.
- Un blocage JS de ~150 ms par page, pendant que le loader est affiché.
  Acceptable — pas d'optimisation retenue.

**Pistes testées et écartées** (ne pas y revenir sans nouvelle mesure) :
`windowSize` élargi à 11 + `removeClippedSubviews` + `updateCellsBatchingPeriod`
(aucun effet), BlurView (`disableAndroidBlur` est déjà actif sur Android),
nombre de menus par boutique.

> ⚠️ Les blocages de 8 à 20 s observés sur émulateur Android venaient de la
> machine hôte saturée, pas du code : sur iPhone, le même parcours ne dépasse
> jamais 165 ms. **Ne jamais conclure une mesure de perf sur émulateur.**

> ⚠️ Une mesure de durée par `Date.now()` capturé au rendu et relu dans un
> `useEffect` donne des valeurs **fausses** (on a vu « 42909 ms ») : l'effet
> s'exécute bien après le rendu.

**La méthode** : instrumenter et lire les logs. Sur ce chantier, les hypothèses
successives (coût des cartes, virtualisation, footer, `onEndReached`) ont toutes
été démenties par la mesure. Instrumenter d'abord.

## Points d'attention

- **`designIndex`** est calculé à l'index dans la liste (`index % 6`). Une
  boutique insérée par socket prend `0` (position de tête).
- **N+1 menus** : `getFastFoodsService` charge les menus **par boutique**. La
  pagination le ramène de 501 à 11 requêtes — acceptable. À revoir sur mesures.
- **Rétrocompatibilité** vérifiée dans les deux sens : ancien front / nouveau
  back (pas de `limit` → catalogue complet) et nouveau front / ancien back
  (pas de `nextCursor` → `hasMore` false, pas de `loadMore`).

## Mise a jour en direct des prix et zones

Voir `socket-events-client.md` (R27) : la boutique modifiee arrive complete par `fastfoodUpdated` et est appliquee sans GET ; `fastfoodsChanged { ids: null }` (reglage global) et un refus de paiement declenchent un rafraichissement silencieux (`hooks/useFastFoodRefreshByIds.ts`).

## Choix de la ville (pilule de localisation)

- Appui sur la pilule (`LocationPill`, `RestaurantHeader.onLocationPress`) →
  `home/HomeCitySheet` : « Ma localisation », « Toutes les villes » (nombre total
  de restos), puis chaque ville desservie avec son nombre de restos
  (`GET /fastfood/cities`). Voile en fondu, sheet qui monte (R28).
- État : `hooks/useHomeCity` (exposé par `FastFoodContext.homeCity`). Ville par
  défaut = celle du backend (ville du client si desservie, sinon la plus proche,
  position connue sans demander de permission). Choix manuel retenu sur
  l'appareil (`AsyncStorage` `home_city_v1`), « Ma localisation » l'oublie.
- Toutes les pages du home (`useFastFoodFetch`, y compris
  `refreshLoadedSilently`) envoient `?city=` ; la 1re page attend la ville
  (`cityReady`, 3 s max) ; un changement de ville recharge le home.
- Pilule : TOUJOURS la ville dont le home montre les boutiques (choisie, ou par
  défaut : ville du client si desservie, sinon la plus proche qui a des
  boutiques, quelle que soit la distance). « Toutes les villes » si choisi ;
  lieu du client (`useCurrentPlaceLabel`) seulement tant qu'aucune ville n'est connue.
- Marchand en mode client : pas de choix (la pilule devient « Mode marchand »),
  le home affiche la ville de SA boutique (`merchantCity`).

### Home sans localisation

Localisation non accordee, sans ville choisie a la main (et hors marchand) :
le home n'affiche pas de boutiques mais `HomeLocationRequired` (bouton
d'activation, ou reglages si refus definitif, et lien « Choisir une ville »
vers `HomeCitySheet`, pour rester utilisable sans GPS, Apple 5.1.1). A
l'acceptation, `homeCity.resetToMyLocation()` recalcule la ville par defaut
avec la vraie position.

---

## Page de recherche (`app/search.tsx`)

Ouverte par la **loupe** du header du home (`RestaurantHeader`, `onSearchPress`,
à la place de l'ancien bouton panier). Indépendante du `FastFoodContext` : la
liste du home n'est jamais touchée.

**Scan QR boutique** : icône caméra à droite de l'input → `ShopQrScanner` (expo-camera, Modal plein écran) → `parseShopQr` extrait l'id de boutique (id seul, `yaammoo://shop/<id>` ou lien `.../shop/<id>`) → `useShopSearch(query, cat, shopId)` charge `GET /fastFood/all?ids=<id>` (une boutique + ses plats) et n'affiche que ses plats ; pastille de la boutique en haut de liste (tap = retire le filtre).

**Lien profond QR (appareil photo)** : `app/+native-intent.tsx` réécrit `yaammoo://shop/<id>` en `/search?shopId=<id>` et mémorise l'id (`pendingShopLink`). Exception : `…/shop/<id>?call=<commande>` (lien d'appel du livreur) ouvre la page d'appel, pas la recherche ([calls.md](./calls.md)). Démarrage à froid connecté : la route protégée est perdue, `app/(tabs)/_layout.tsx` consomme l'id et pousse `/search` (400 ms, sauf si la recherche l'a déjà pris). App ouverte : `search.tsx` suit le param `shopId`. Le home ne lève pas le splash tant qu'un lien est en attente : la recherche (`onLayout`) le lève, donc pas de passage visible par le home. Icône scan du header du home (remplace le raccourci commandes) = `ShopQrScanner` direct, puis `/search?shopId=`. Retour de la recherche = `router.back()` (repli `replace("/")`).

```
src/features/search/
├── hooks/useShopSearch.ts          # Recherche SERVEUR GET /fastFood/all?q= (boutique OU plat), debounce 300 ms, pages de 50 par curseur (loadMore en bas de liste) ; filtre local = plats concernés + catégorie
├── utils/searchFilters.ts          # Filtres = CATEGORIES du home (par position), mots-clés sur le nom du plat ; chaque mot saisi (partiel, sans accents) dans le plat, sa description ou la boutique
└── components/SearchResultRow.tsx  # Gabarit UNIQUE, hauteur fixe SEARCH_ROW_HEIGHT (getItemLayout)
```

- Liste : `FlatList` à gabarit unique et hauteur fixe (aucune mesure au scroll).
- Tap sur un plat : même checkout que le home (`useHomeCheckout` + `CheckoutSheet`),
  menu enrichi des infos de livraison de la boutique ; messages par toast global.

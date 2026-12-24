# Personnel boutique (Settings → Boutique → Personnel)

Écran plein écran du marchand pour gérer son équipe : **quotas**, **rôles** (et
leurs permissions), **membres** (création, fiche, suspension, retrait) et
**livreurs** (demandes + équipe). Remplace l'ancien écran « Livreurs »
(`DriverManageModal`, supprimé) : les livreurs font désormais partie du personnel.

Maquette : canevas Design « Gestion du personnel » — base « Bento » (variante 1)
avec l'anneau de postes et les cartes de rôle de la variante 2 (annotations du
propriétaire), parcours entrée / livreurs / création / rôle / fiche.

## Fichiers

```
src/features/staff/
├── types/staff.types.ts          # StaffRole, StaffMember, StaffPlan, drafts, StaffResult, StaffTab
├── services/staffService.ts      # HTTP /staff + STAFF_FREE_PLAN + staffErrorMessage
├── utils/
│   ├── staffPermissions.ts       # Catalogue (clé → libellé, libellé court, icône, groupe), buildCatalog, isFullAccess
│   └── staffFormat.ts            # toE164 / formatPhone (+237), noms, initiales, timeAgo, plural
├── hooks/
│   ├── useStaff.ts               # Membres + rôles + catalogue, chargés à l'ouverture ; create/update/remove
│   ├── useStaffDrivers.ts        # Demandes (pending, dédup par candidat) + livreurs, temps réel (bus DriverContext)
│   ├── useStaffDriverProfiles.ts # Note + livrées + en course par livreur (GET /driver/:id, scope marchand)
│   └── useStaffPendingCount.ts   # Nombre de demandes en attente pour la tuile Settings
└── components/
    ├── StaffManageModal.tsx      # Écran : TabHeader, quotas, onglets, FAB, feuilles, confirmation, toast
    ├── StaffHeader.tsx           # En-tête blanc plein (titre, sous-titre, Retour), copie de TabHeader sans flou
    ├── StaffSummaryCard.tsx      # Carte d'en-tête : gérant (nom du propriétaire) + anneau rôles / membres / livreurs
    ├── StaffSlotsCard.tsx        # Anneau segmenté des postes (react-native-svg) + barre des livreurs
    ├── StaffTeamTab.tsx          # « Rôles de la boutique » + cartes de rôle + carte Livreurs + état vide
    ├── StaffRoleCard.tsx         # Carte d'un rôle « Par rôle » (sombre si accès complet), avatars empilés
    │                             #   + résumé même pour 1 membre ; pastille « Voir » → feuille des membres
    ├── StaffRoleMembersSheet.tsx # Feuille d'un rôle : titre, « Modifier », membres en bloc Bento, suppression si vide
    ├── StaffMemberRow.tsx        # Ligne membre (invitation / accès coupé / chevron)
    ├── StaffDriversCard.tsx      # Carte grise « Livreurs » de l'onglet Équipe → ouvre l'onglet Livreurs
    ├── StaffDriverCreateSheet.tsx # Page « Nouveau livreur » : créer un compte / ajouter / inviter (POST /driver/recruit/:fastFoodId)
    ├── StaffDriversPage.tsx      # Page « Livreurs » (app/shop/drivers.tsx, Gestion → Livreurs) : demandes, livreurs, Ajouter
    ├── StaffDriversSheet.tsx     # Feuille de la carte Livreurs de Personnel (liste) ; « Gérer » → page Livreurs
    ├── StaffDriversTab.tsx       # Demandes reçues (Refuser / Accepter) + Mes livreurs (retirer)
    ├── StaffSheet.tsx            # Feuille du bas générique (fiche membre)
    ├── StaffPage.tsx             # Page entière des formulaires membre / rôle, dans un <Modal> plein écran
    │                             #   (couvre header et tab bar ; la page rôle s'empile sur la page membre)
    ├── StaffMemberCreateSheet.tsx# « Nouveau membre » : téléphone, prénom/nom, rôle + aperçu, email facultatif
    ├── StaffRoleSheet.tsx        # Rôle (création / modification) : nom, « Partir de », interrupteurs groupés
    ├── StaffMemberSheet.tsx      # Fiche : appeler, changer de rôle, suspendre, permissions héritées, retrait
    ├── StaffConfirmDialog.tsx    # Confirmation destructive (<Modal>)
    ├── StaffAvatar.tsx · StaffSwitch.tsx · StaffPrimaryButton.tsx
    └── staffTheme.ts             # Palette ST (copie de broadcastTheme, R16) + capsLabel
```

## Contrat backend (`/staff`, Bearer posé par `setupHttp`)

| Méthode | Route | Usage |
|---|---|---|
| GET | `/staff/permissions` | Catalogue `[{ key, label }]` (échec → catalogue local) |
| GET / POST | `/staff/:fastFoodId/members` | Liste / création `{ phoneNumber (E.164), roleId, prenom?, nom?, email?, password? }` |
| PATCH / DELETE | `/staff/:fastFoodId/members/:memberId` | `{ roleId? , active? }` (active false = suspension) / retrait |
| GET / POST | `/staff/:fastFoodId/roles` | Liste / création `{ name, permissions[] }` |
| PATCH / DELETE | `/staff/:fastFoodId/roles/:roleId` | Modification / suppression (409 tant qu'attribué) |

Réponses `{ success, data }` ; en erreur, `message` du backend est affiché en toast
(`staffErrorMessage`). Membre : `userId` null = jamais connecté (« Invitation »).
Le propriétaire a implicitement toutes les permissions ; un rôle qui les a toutes
s'affiche en carte sombre « Accès complet ».

Livreurs : endpoints `/driver/*` inchangés (voir [driver.md](./driver.md)).

## Quotas

Le backend n'expose **pas encore** de quota de personnel : `STAFF_FREE_PLAN`
(`staffService.ts`) porte les valeurs affichées (8 membres, 5 livreurs, plan
« Gratuit »), en un seul endroit. Poste plein → FAB grisé ; places de livreur
pleines → « Accepter » refusé par toast. À brancher sur le backend dès qu'il sert
un plan.

## Parcours

- **Page entière** : l'écran s'ouvre dans un `<Modal>` plein écran (couvre header
  et tab bar, aucun changement de navbar) ; FAB et feuilles sur la safe-area.
- **En-tête** : `StaffSummaryCard` (gérant + anneau rôles / membres / livreurs).

- **Entrée** : tuile « Personnel » (`people-outline`) ; teinte accent + mention
  « n demandes » quand des candidatures attendent (`useStaffPendingCount`, rechargé
  à la fermeture de l'écran et à chaque event socket de demande).
- **Deep-link** : `?section=drivers` ouvre Personnel sur l'onglet Livreurs,
  `?section=staff` sur Équipe (`useSettingsSubScreens` → `staffTab`).
- **Équipe** : cartes `StaffRoleCard` triées (accès complet, puis les plus peuplés) ;
  appui = feuille `StaffRoleMembersSheet` (membres → fiche, « Modifier », « Supprimer le
  rôle » si vide). Les
  membres dont le rôle n'existe plus sont regroupés dans « Sans rôle ».
- **Nouveau membre** : « Nouveau rôle » ou « Modifier » ouvrent la feuille rôle
  par-dessus ; un rôle créé depuis là est présélectionné.
- **Fiche** : « Suspendre » et l'interrupteur « Accès actif » font le même PATCH
  `active` ; « Retirer de la boutique » passe par une confirmation.

- **Ajouter un livreur** (bouton bas de l'onglet Livreurs) : `StaffDriverCreateSheet`,
  trois modes (créer le compte, ajouter un compte existant, inviter). L'invité répond
  dans « Mes demandes » (`DriverMyApplicationsModal`, statut `invited`).
  Puces « Par numéro » / « Par email » pour Ajouter / Inviter ; le backend cherche le compte d'abord et, s'il n'existe pas, son message (404, « Créez-le avec Créer un compte ») s'affiche en toast. Créer un compte : numéro requis.

- **Plus d'onglet Livreurs dans Personnel** : la carte Livreurs ouvre `StaffDriversSheet` ;
  la gestion (demandes, retrait, ajout) est la page `/shop/drivers` (Gestion → Livreurs).
  `?section=drivers` redirige vers cette page.

## Mode personnel (employé connecté)

`src/features/merchant/context/MerchantModeContext.tsx` (monté à la racine, sous `AuthProvider`) :

- Boutiques accessibles = la sienne (propriétaire, toutes permissions) + ses postes (`GET /staff/me`, `staffService.getMyPosts`).
- Démarrage : sa boutique, sinon son poste unique, sinon mode client. Plusieurs boutiques : l'utilisateur choisit (`StaffShopPickerSheet`) en passant en mode personnel depuis le profil.
- Mode personnel = même interface que le marchand, sur la boutique du poste. `fastFoodId` du contexte = boutique active : TOUT l'écran marchand le lit (jamais `userData.fastFoodId`).
- `can(permission)` : actions hors rôle **grisées** (cases Gestion, boutons Valider / Lancer / Terminer de `MerchantOrderCard`, Retirer du portefeuille réservé au propriétaire). Le backend les refuse aussi.

## Mode travail (personnel ET livreur) — navbar dédiée

`isWorkMode` (contexte) = mode personnel OU mode livreur (compte avec `driverId`, `isDriverMode`).
Au démarrage, un employé (poste unique) ou un livreur entre directement dans ce mode.

- Navbar : **Attente** (route `index`) / **En cours** (`work-progress`) / **Terminé** (`work-done`) / Notifications / Profil.
  Écran commun : `src/features/staff/components/WorkOrdersScreen.tsx`.
  - Personnel : `work-orders/WorkOrderPanel` (copie R16 de `OrderManagePanel`, découpée : `useWorkOrderData`, `WorkFinishedList`, styles), statut imposé par l'onglet (pending / processing / finished+delivering+delivered), pas de barre basse.
  - Livreur : `work-orders/DriverStagePanel` (copie R16 de `DriverOrderPanel`) sur ses livraisons (finished / delivering / delivered) : déroulés Express / créneaux, **sans** sous-tabs de statut, l'onglet de la navbar les remplace.
- Header partout (`WorkHeader`) : `MerchantHomeHeader` en miroir — avatar et textes de la boutique inchangés (avatar à gauche), bouton filtres à droite à la place de « Mode client » (ouvre le sheet passé / futur / périodes).
- Droits (personnel) : Attente, En cours et Terminé s'ouvrent si le rôle a AU MOINS UNE de `orders.validate` / `orders.finish` / `orders.deliver` ; chaque action (Valider, Terminer, Lancer, Lancer tout) reste grisée sans sa propre permission. Tap d'onglet sans le droit : toast « Accès non permis », l'onglet ne s'ouvre pas ; page atteinte quand même : « Vous n'avez pas les droits d'accès à cette page ». Notifications : ouvert à tous.
- Profil personnel (`StaffProfileSections`) : Messages / Personnel / Livreurs, puis Gestion menu / boisson / annonce, puis Notifications / Mode sombre / Langue / Contactez-nous, puis la carte de mode. Élément sans permission : toast, pas d'ouverture.
- Livreur : rattaché à une ou plusieurs boutiques (`GET /driver/stores/:driverId`) ; plusieurs = il choisit la boutique en passant en mode livreur. Header = cette boutique (même header que le personnel), onglets = ses livraisons pour elle. Profil = profil client normal + carte « Mode livreur actif ».

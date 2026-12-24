# Envoi instantané dans les chats

Règle commune à **tous** les chats de l'app (support client, messages boutique,
chat livreur <-> client) : au tap sur « envoyer », la bulle apparaît et monte
**tout de suite**. Le réseau travaille après.

> Avant (jusqu'au 24/12/2026) : la bulle n'était ajoutée qu'à la réponse du
> serveur, d'où une latence visible entre le tap et l'affichage, et la saisie
> était verrouillée pendant ce temps.

## Déroulé

1. Tap : bulle ajoutée avec un identifiant provisoire (`localId`, `status:
   "sending"`), saisie vidée dans le même rendu. La saisie n'est **jamais**
   verrouillée par un envoi : on peut enchaîner les messages.
2. L'appel réseau passe par une **file** (un message à la fois) : l'ordre écrit
   est l'ordre reçu, et le deuxième message d'un nouveau fil attend l'id créé par
   le premier.
3. Réponse du serveur : la bulle devient le message enregistré **sur place** (même
   clé React `messageKey`, donc ni clignotement ni saut).
4. Écho socket du même message : reconnu (`localId`, sinon le texte d'un message
   en cours d'envoi), jamais affiché en double, même s'il arrive avant la réponse.
5. Échec : la bulle reste, « Non envoyé. Touchez pour réessayer. » ; un tap
   renvoie le message, qui repasse en dernier. Chat déjà fermé : toast.

| `status` | Sous la bulle |
|---|---|
| `sending` | horloge |
| absent | coche (enregistré par le serveur) |
| `failed` | alerte + « Non envoyé. Touchez pour réessayer. » |

Aucun délai maximum n'est posé sur l'appel : hors connexion, `setupHttp.ts` le
refuse aussitôt, et une coupure l'interrompt (cf. [http-versioning.md](./http-versioning.md)),
la file ne reste donc pas bloquée.

## Fichiers

- `src/services/chat/outgoingMessages.ts` : fonctions pures partagées
  (`newLocalId`, `messageKey`, `receiveMessage`, `confirmMessage`, `failMessage`,
  `resendMessage`, `mergeMessages`). Seule partie commune : chaque chat garde ses composants et
  son hook (R16).
- Utilisé par `useSupportConversation` ([support.md](./support.md)) et
  `useMerchantSupportConversation` ([support-merchant.md](./support-merchant.md)) et le
  store du chat livreur ↔ client ([chat-livreur-client.md](./chat-livreur-client.md)).

## Dans la liste

- La bulle qu'on vient d'écrire monte de 16 px en 170 ms (driver natif) ; les
  messages déjà enregistrés s'affichent sans animation.
- Premier affichage d'un fil : on se place en bas sans défiler ; ensuite, chaque
  nouveau message fait défiler en douceur.
- Clavier ouvert : la liste reste calée sur le dernier message.

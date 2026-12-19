# Annulation sur demande : le client demande, le marchand décide

**Gravité : ÉLEVÉE — à régler rapidement.**

L'annulation par le client devient une **demande** que le marchand accepte ou
refuse. Pendant de la tâche backend
`yaammoo-backend/todo/user/feature/annulation-sur-demande.md`.

## Fait

[x] Client : demande d'annulation (`cancelRequest`), « En attente de la réponse du
    marchand », « Renvoyer la demande », refus affiché (`OrderCancelButton`)
[x] Marchand WhatsApp : demande reçue avec deux boutons (backend)
[x] Versioning R11 (`cancel_request_min_app_version`), verrou de concurrence
[x] Backend : demande par défaut pour toutes les boutiques, push au marchand,
    `POST /order/:orderId/cancel-request/accept|refuse`
[x] App marchand : bouton « Annulation » sur la carte + sheet Accepter / Refuser
[x] Client : toast global (R22) à la décision du marchand

## Reste à faire

[x] Délai sans réponse du marchand : décidé le 16/11/2026, aucun délai d'expiration ;
    la demande reste en attente et le client peut la renvoyer après 15 min
    (`settings_app.cancel_request_resend_minutes`, `cancelRequest.service.js`). Vérifié le 19/12/2026.

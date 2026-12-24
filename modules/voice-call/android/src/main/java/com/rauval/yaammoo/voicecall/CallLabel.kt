package com.rauval.yaammoo.voicecall

/**
 * Textes de l'ecran d'appel et des notifications. L'app envoie la traduction de chacun
 * (`configure({ labels })`, cle = [key]) ; le francais ecrit ici ne sert que si elle manque
 * (application mise a jour, pas encore ouverte). Meme liste que CallLabel.swift et que
 * `src/features/calls/services/callLabels.ts`.
 */
internal enum class CallLabel(val key: String, val french: String) {
  DRIVER("driver", "Votre livreur"),
  CLIENT("client", "Votre client"),
  INCOMING("incoming", "Appel entrant"),
  CALLING("calling", "Appel en cours…"),
  RINGING("ringing", "Ça sonne…"),
  CONNECTING("connecting", "Connexion…"),
  ONLINE("online", "En ligne"),
  WEAK("weak", "Connexion faible"),
  RECONNECTING("reconnecting", "Reconnexion…"),
  DRIVER_UNREACHABLE("driverUnreachable", "Livreur injoignable par internet"),
  CLIENT_UNREACHABLE("clientUnreachable", "Client injoignable par internet"),
  STILL_TRYING("stillTrying", "Nous essayons encore de le joindre."),
  CALL_BY_PHONE("callByPhone", "Appeler par téléphone"),
  PHONE_COST("phoneCost", "Appel normal, au tarif de votre opérateur."),
  ANSWER("answer", "Répondre"),
  DECLINE("decline", "Refuser"),
  HANG_UP("hangUp", "Raccrocher"),
  CLOSE("close", "Fermer"),
  MINIMIZE("minimize", "Réduire"),
  MICROPHONE("microphone", "Micro"),
  MICROPHONE_OFF("microphoneOff", "Micro coupé"),
  SPEAKER("speaker", "Haut-parleur"),
  EARPIECE("earpiece", "Téléphone"),
  HEADSET("headset", "Écouteurs"),
  BLUETOOTH("bluetooth", "Bluetooth"),
  ONGOING("ongoing", "Appel en cours"),
  ENDED("ended", "Appel terminé"),
  DECLINED("declined", "Appel refusé"),
  BUSY("busy", "Déjà en appel"),
  NO_ANSWER("noAnswer", "Pas de réponse"),
  LOST("lost", "Connexion perdue"),
  FAILED("failed", "L’appel n’a pas abouti"),
  MAX_DURATION("maxDuration", "Durée maximum atteinte"),
  ELSEWHERE("elsewhere", "Répondu sur un autre téléphone"),
  MICROPHONE_NEEDED("microphoneNeeded", "Autorisez le micro pour parler"),
  CHANNEL_INCOMING("channelIncoming", "Appels entrants"),
  CHANNEL_ONGOING("channelOngoing", "Appel en cours"),
}

/**
 Textes de l'ecran d'appel. L'app envoie les traductions (`callLabels.ts`, memes cles) ;
 le francais ne sert que si un appel arrive avant la premiere ouverture.
 */
enum CallLabel: String {
  case driver, client
  case incoming, calling, ringing, connecting
  case online, weak, reconnecting
  case driverUnreachable, clientUnreachable, stillTrying, callByPhone, phoneCost
  case answer, decline, hangUp, close, minimize
  case microphone, microphoneOff, speaker, earpiece, headset, bluetooth
  case ongoing, ended, declined, busy, noAnswer, lost, failed, maxDuration, elsewhere
  case microphoneNeeded

  var french: String {
    switch self {
    case .driver: return "Votre livreur"
    case .client: return "Votre client"
    case .incoming: return "Appel entrant"
    case .calling: return "Appel en cours…"
    case .ringing: return "Ça sonne…"
    case .connecting: return "Connexion…"
    case .online: return "En ligne"
    case .weak: return "Connexion faible"
    case .reconnecting: return "Reconnexion…"
    case .driverUnreachable: return "Livreur injoignable par internet"
    case .clientUnreachable: return "Client injoignable par internet"
    case .stillTrying: return "Nous essayons encore de le joindre."
    case .callByPhone: return "Appeler par téléphone"
    case .phoneCost: return "Appel normal, au tarif de votre opérateur."
    case .answer: return "Répondre"
    case .decline: return "Refuser"
    case .hangUp: return "Raccrocher"
    case .close: return "Fermer"
    case .minimize: return "Réduire"
    case .microphone: return "Micro"
    case .microphoneOff: return "Micro coupé"
    case .speaker: return "Haut-parleur"
    case .earpiece: return "Téléphone"
    case .headset: return "Écouteurs"
    case .bluetooth: return "Bluetooth"
    case .ongoing: return "Appel en cours"
    case .ended: return "Appel terminé"
    case .declined: return "Appel refusé"
    case .busy: return "Déjà en appel"
    case .noAnswer: return "Pas de réponse"
    case .lost: return "Connexion perdue"
    case .failed: return "L’appel n’a pas abouti"
    case .maxDuration: return "Durée maximum atteinte"
    case .elsewhere: return "Répondu sur un autre téléphone"
    case .microphoneNeeded: return "Autorisez le micro pour parler"
    }
  }
}

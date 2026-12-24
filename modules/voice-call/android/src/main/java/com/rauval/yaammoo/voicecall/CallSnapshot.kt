package com.rauval.yaammoo.voicecall

/** Ou en est l'appel, vu de CE telephone. */
internal enum class CallPhase(val key: String) {
  IDLE("idle"),

  /** J'appelle, l'autre n'a pas encore decroche. */
  OUTGOING("outgoing"),

  /** On m'appelle : ce telephone sonne. */
  INCOMING("incoming"),

  /** Decroche, la voix n'est pas encore etablie. */
  CONNECTING("connecting"),
  CONNECTED("connected"),

  /** Termine : la raison reste affichee un instant. */
  ENDED("ended"),
}

/** Qualite du lien, pour le badge de couleur de l'ecran d'appel. */
internal enum class CallLink(val key: String) {
  GOOD("good"),
  WEAK("weak"),
  RECONNECTING("reconnecting"),
}

/** Sorties du son, avec leur code dans le SDK Agora (`setRouteInCommunicationMode`). */
internal enum class CallRoute(val key: String, val agora: Int) {
  EARPIECE("earpiece", 1),
  SPEAKER("speaker", 3),
  BLUETOOTH("bluetooth", 5),
  HEADSET("headset", 0),
}

/** Photo de l'appel a un instant : tout ce que l'ecran, la notification et l'app affichent. */
internal data class CallSnapshot(
  val phase: CallPhase = CallPhase.IDLE,
  val credentials: CallCredentials? = null,
  /** Le telephone de l'autre sonne vraiment : sa connexion est active. */
  val remoteRinging: Boolean = false,
  /** Aucun signal de l'autre telephone : l'appel par l'operateur est propose. */
  val unreachable: Boolean = false,
  /** Heure de l'horloge (ms) ou la conversation a commence, 0 avant. */
  val connectedAt: Long = 0,
  val muted: Boolean = false,
  val link: CallLink = CallLink.GOOD,
  val route: CallRoute = CallRoute.EARPIECE,
  val routes: List<CallRoute> = listOf(CallRoute.EARPIECE, CallRoute.SPEAKER),
  /** Nom du casque Bluetooth, quand Android le donne. */
  val bluetoothName: String = "",
  val endReason: String? = null,
) {
  /** Un appel occupe ce telephone (un appel termine mais encore affiche ne compte pas). */
  val isActive: Boolean get() = phase != CallPhase.IDLE && phase != CallPhase.ENDED

  /** Numero a proposer, ou null : pas de repli tant que l'autre telephone repond. */
  val phoneFallback: String?
    get() = credentials?.peerPhone?.takeIf { unreachable && it.isNotEmpty() }

  /** Ce que l'app (JavaScript) recoit a chaque changement. Jamais le jeton, la cle ni le numero. */
  fun toMap(): Map<String, Any?> = mapOf(
    "phase" to phase.key,
    "callId" to credentials?.callId,
    "orderId" to credentials?.orderId,
    "peerName" to credentials?.peerName,
    "peerRole" to credentials?.let { if (it.peerIsDriver) "driver" else "client" },
    "remoteRinging" to remoteRinging,
    "unreachable" to unreachable,
    "connectedAt" to connectedAt.toDouble(),
    "muted" to muted,
    "link" to link.key,
    "route" to route.key,
    "endReason" to endReason,
  )
}

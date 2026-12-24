package com.rauval.yaammoo.voicecall

/** Les phrases de l'appel, communes a l'ecran et a la notification. */
internal class CallText(private val config: CallConfig) {

  /** Ligne d'etat. En conversation, l'ecran et la notification affichent la duree a sa place. */
  fun status(snapshot: CallSnapshot): String = config.label(
    when (snapshot.phase) {
      CallPhase.IDLE -> CallLabel.ENDED
      CallPhase.INCOMING -> CallLabel.INCOMING
      CallPhase.OUTGOING -> when {
        snapshot.remoteRinging -> CallLabel.RINGING
        snapshot.unreachable -> unreachable(snapshot)
        else -> CallLabel.CALLING
      }
      CallPhase.CONNECTING -> CallLabel.CONNECTING
      CallPhase.CONNECTED -> CallLabel.ONGOING
      CallPhase.ENDED -> end(snapshot)
    },
  )

  /** Qui, et pour quelle commande : « Votre livreur · Commande n° 12 ». */
  fun subtitle(credentials: CallCredentials): String =
    listOf(
      // Sans nom, le role est deja affiche en grand.
      if (credentials.peerName.isEmpty()) "" else config.roleLabel(credentials),
      credentials.orderLabel,
    ).filter { it.isNotEmpty() }.joinToString(" · ")

  private fun unreachable(snapshot: CallSnapshot): CallLabel =
    if (snapshot.credentials?.peerIsDriver == true) CallLabel.DRIVER_UNREACHABLE else CallLabel.CLIENT_UNREACHABLE

  private fun end(snapshot: CallSnapshot): CallLabel {
    if (snapshot.unreachable) return unreachable(snapshot)
    return when (snapshot.endReason) {
      CallEnd.DECLINED -> CallLabel.DECLINED
      CallEnd.BUSY -> CallLabel.BUSY
      CallEnd.NO_ANSWER -> CallLabel.NO_ANSWER
      CallEnd.LOST -> CallLabel.LOST
      CallEnd.FAILED -> CallLabel.FAILED
      CallEnd.MAX_DURATION -> CallLabel.MAX_DURATION
      CallEnd.ELSEWHERE -> CallLabel.ELSEWHERE
      CallEnd.MICROPHONE -> CallLabel.MICROPHONE_NEEDED
      else -> CallLabel.ENDED
    }
  }
}

/** Raisons de fin : celles du serveur, plus deux qui ne concernent que ce telephone. */
internal object CallEnd {
  const val HANGUP = "hangup"
  const val CANCELLED = "cancelled"
  const val DECLINED = "declined"
  const val BUSY = "busy"
  const val NO_ANSWER = "no_answer"
  const val UNREACHABLE = "unreachable"
  const val LOST = "lost"
  const val FAILED = "failed"
  const val MAX_DURATION = "max_duration"

  /** Un autre telephone du meme compte a repondu. */
  const val ELSEWHERE = "elsewhere"

  /** Micro refuse : le serveur le connait comme [FAILED]. */
  const val MICROPHONE = "microphone"
}

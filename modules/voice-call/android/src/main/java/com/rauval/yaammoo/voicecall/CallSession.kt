package com.rauval.yaammoo.voicecall

import android.content.Context
import android.telecom.DisconnectCause
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withTimeoutOrNull

/**
 * UN appel, du premier signal a sa fin : etats, minuteries, dialogue avec le serveur, son.
 * Ne connait ni l'ecran ni la notification : il publie une photo de l'appel a chaque
 * changement, et CallManager l'affiche. Fil principal uniquement.
 */
internal class CallSession(
  context: Context,
  val credentials: CallCredentials,
  /** Portee du module : l'annonce de la fin au serveur survit a l'appel. */
  private val background: CoroutineScope,
  private val host: Host,
) : CallEngine.Listener, CallTelecom.Listener {

  interface Host {
    fun onSnapshot(session: CallSession)

    /** Decroche depuis un casque ou une montre : meme chemin que le bouton « Repondre ». */
    fun onAnswerRequested(session: CallSession)

    /** Le serveur connait la fin de l'appel (ou n'a pas repondu a temps). */
    fun onEndSent(session: CallSession)
  }

  private val config = CallConfig(context)
  private val api = CallApi(config, credentials)
  private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
  private val engine = CallEngine(context, this)
  private val telecom = CallTelecom(context, this)
  private val ringer = CallRinger(context)
  private val ringback = CallRingback(context)
  private val focus = CallAudioFocus(context)
  private val locks = CallLocks(context)

  /** Duree de vie des verrous : au-dela, l'appel est forcement fini. */
  private val lockLimitMs = 1_000L * (
    credentials.phoneFallbackSeconds + credentials.ringSeconds + credentials.maxSeconds + LOCK_MARGIN_SECONDS
    )
  private var engineJoined = false

  /** Fin de la sonnerie, puis duree maximum de la conversation. */
  private var limit: Job? = null

  /** L'autre n'est pas (ou plus) dans la conversation. */
  private var absence: Job? = null

  /** Notre propre connexion est coupee. */
  private var cut: Job? = null

  var snapshot = CallSnapshot(credentials = credentials)
    private set(value) {
      if (value == field) return
      field = value
      val atEar = value.isActive && value.phase != CallPhase.INCOMING && value.route == CallRoute.EARPIECE
      locks.ear(atEar, lockLimitMs)
      host.onSnapshot(this)
    }

  // --- Demandes de la personne ---

  fun startOutgoing() {
    begin(CallPhase.OUTGOING)
    focus.talk()
    telecom.start(credentials, config.peerName(credentials))
    // Deja dans la conversation pendant la sonnerie : la voix passe des que l'autre decroche.
    if (!join()) return
    val wait = credentials.phoneFallbackSeconds
    limitRinging(wait + credentials.ringSeconds)
    if (wait > 0) {
      scope.launch {
        delay(wait * 1_000L)
        if (snapshot.phase == CallPhase.OUTGOING && !snapshot.remoteRinging) {
          snapshot = snapshot.copy(unreachable = true)
        }
      }
    }
  }

  fun startIncoming() {
    begin(CallPhase.INCOMING)
    focus.ring()
    ringer.start(scope)
    telecom.start(credentials, config.peerName(credentials))
    limitRinging(credentials.ringSeconds)
  }

  fun answer() {
    if (snapshot.phase != CallPhase.INCOMING) return
    ringer.stop()
    limit?.cancel()
    focus.talk()
    snapshot = snapshot.copy(phase = CallPhase.CONNECTING)
    telecom.answer()
    expectPeer(PEER_ARRIVAL_MS)
    // Un seul telephone sonnait : inutile d'attendre l'accord du serveur, la voix part de suite.
    if (credentials.exclusive && !join()) return
    scope.launch { accept() }
  }

  fun hangUp() = finish(
    when (snapshot.phase) {
      CallPhase.INCOMING -> CallEnd.DECLINED
      CallPhase.OUTGOING -> CallEnd.CANCELLED
      else -> CallEnd.HANGUP
    },
  )

  fun silenceRinger() = ringer.stop()

  fun setMuted(muted: Boolean) {
    if (!snapshot.isActive) return
    engine.mute(muted)
    snapshot = snapshot.copy(muted = muted)
  }

  fun setRoute(route: CallRoute) {
    if (!snapshot.isActive) return
    if (telecom.ready) {
      // La photo change quand Android confirme : lui seul sait si le casque a pris le son.
      telecom.route(route)
      return
    }
    engine.speaker(route == CallRoute.SPEAKER)
    snapshot = snapshot.copy(route = route)
  }

  /** @param notify faux quand la fin vient du serveur, qui la connait deja. */
  fun finish(reason: String, notify: Boolean = true) {
    if (!snapshot.isActive) return
    scope.cancel()
    ringer.stop()
    ringback.stop()
    engine.leave()
    telecom.end(disconnectCause(reason))
    focus.release()
    snapshot = snapshot.copy(
      phase = CallPhase.ENDED,
      endReason = reason,
      // Raccrocher soi-meme, c'est aussi refuser le telephone propose a l'ecran.
      unreachable = reason == CallEnd.UNREACHABLE || (snapshot.unreachable && reason != CallEnd.CANCELLED),
    )
    background.launch {
      if (notify) {
        val known = if (reason == CallEnd.MICROPHONE) CallEnd.FAILED else reason
        withTimeoutOrNull(END_LIMIT_MS) { api.end(known) }
      }
      locks.release()
      host.onEndSent(this@CallSession)
    }
  }

  // --- Serveur ---

  /** Etat recu en reponse a un signe de vie, ou par le socket de l'app quand elle est ouverte. */
  fun onServerState(state: ServerCallState) {
    if (state.callId != credentials.callId || !snapshot.isActive) return
    when (state.status) {
      "ended" -> finish(state.endReason ?: CallEnd.HANGUP, notify = false)
      "accepted" -> if (credentials.isCaller) onAccepted() else onAnsweredBy(state.answeredDeviceId)
      else -> if (credentials.isCaller && state.remoteRinging) onRemoteRinging()
    }
  }

  private fun begin(phase: CallPhase) {
    locks.hold(lockLimitMs)
    snapshot = snapshot.copy(phase = phase)
    scope.launch { syncLoop() }
  }

  /**
   * Signe de vie regulier : c'est lui qui dit a l'appelant que ce telephone sonne vraiment,
   * et qui rapporte ici ce que l'autre a fait.
   */
  private suspend fun syncLoop() {
    while (snapshot.isActive) {
      val reply = api.sync(
        when (snapshot.phase) {
          CallPhase.CONNECTED -> "connected"
          CallPhase.CONNECTING -> "connecting"
          else -> "ringing"
        },
      )
      reply.state?.let(::onServerState)
      // Cle refusee ou appel inconnu : cet appel n'existe pas (plus) pour le serveur.
      if (reply.httpCode == HTTP_UNAUTHORIZED || reply.httpCode == HTTP_NOT_FOUND) {
        finish(CallEnd.FAILED, notify = false)
      }
      delay(if (snapshot.phase == CallPhase.CONNECTED) SYNC_TALKING_MS else SYNC_RINGING_MS)
    }
  }

  /** Repete jusqu'a une reponse claire : decrocher ne doit pas dependre d'un reseau parfait. */
  private suspend fun accept() {
    while (snapshot.phase == CallPhase.CONNECTING) {
      val reply = api.accept()
      when {
        reply.accepted -> {
          if (!credentials.exclusive) join()
          return
        }
        reply.code == "answered_elsewhere" -> return finish(CallEnd.ELSEWHERE, notify = false)
        reply.reached -> return finish(reply.state?.endReason ?: CallEnd.FAILED, notify = false)
      }
      delay(ACCEPT_RETRY_MS)
    }
  }

  private fun onAccepted() {
    if (snapshot.phase != CallPhase.OUTGOING) return
    ringback.stop()
    limit?.cancel()
    snapshot = snapshot.copy(phase = CallPhase.CONNECTING, remoteRinging = true, unreachable = false)
    expectPeer(PEER_ARRIVAL_MS)
  }

  private fun onAnsweredBy(deviceId: String?) {
    if (deviceId != null && deviceId != config.deviceId) finish(CallEnd.ELSEWHERE, notify = false)
  }

  private fun onRemoteRinging() {
    if (snapshot.phase != CallPhase.OUTGOING || snapshot.remoteRinging) return
    snapshot = snapshot.copy(remoteRinging = true, unreachable = false)
    // Le signal est arrive tard : l'autre a quand meme tout son temps pour repondre.
    limitRinging(credentials.ringSeconds)
    startRingback()
  }

  // --- Voix ---

  private fun join(): Boolean {
    if (engine.join(credentials)) return true
    finish(CallEnd.FAILED)
    return false
  }

  override fun onEngineJoined() {
    engineJoined = true
    if (snapshot.muted) engine.mute(true)
    if (telecom.ready) engine.follow(snapshot.route)
    startRingback()
  }

  override fun onPeerJoined() {
    if (!snapshot.isActive) return
    absence?.cancel()
    ringback.stop()
    if (snapshot.connectedAt > 0) {
      snapshot = snapshot.copy(link = CallLink.GOOD)
      return
    }
    if (credentials.isCaller) telecom.active()
    limit?.cancel()
    limit = scope.launch {
      delay(credentials.maxSeconds * 1_000L)
      finish(CallEnd.MAX_DURATION)
    }
    snapshot = snapshot.copy(
      phase = CallPhase.CONNECTED,
      connectedAt = System.currentTimeMillis(),
      remoteRinging = true,
      unreachable = false,
      link = CallLink.GOOD,
    )
  }

  override fun onPeerLeft(dropped: Boolean) {
    if (!dropped) return finish(CallEnd.HANGUP)
    if (!snapshot.isActive) return
    snapshot = snapshot.copy(link = CallLink.RECONNECTING)
    expectPeer(PEER_RETURN_MS)
  }

  override fun onEngineLink(link: CallLink) {
    if (!snapshot.isActive) return
    if (link != CallLink.RECONNECTING) {
      cut?.cancel()
      cut = null
    } else if (cut == null) {
      cut = scope.launch {
        delay(OWN_RETURN_MS)
        finish(CallEnd.LOST)
      }
    }
    // Notre lien est bon, mais l'autre n'est toujours pas revenu : on l'attend encore.
    val peerGone = snapshot.phase == CallPhase.CONNECTED && absence?.isActive == true
    snapshot = snapshot.copy(link = if (peerGone) CallLink.RECONNECTING else link)
  }

  override fun onEngineRoute(route: CallRoute) {
    if (telecom.ready || !snapshot.isActive) return
    val routes = (snapshot.routes + route).distinct().sorted()
    snapshot = snapshot.copy(route = route, routes = routes)
  }

  override fun onEngineFailed() = finish(CallEnd.FAILED)

  /** La tonalite dit une seule chose : l'autre telephone sonne vraiment. */
  private fun startRingback() {
    if (engineJoined && credentials.isCaller && snapshot.phase == CallPhase.OUTGOING && snapshot.remoteRinging) {
      ringback.start()
    }
  }

  private fun limitRinging(seconds: Int) {
    limit?.cancel()
    limit = scope.launch {
      delay(seconds * 1_000L)
      finish(CallEnd.NO_ANSWER)
    }
  }

  private fun expectPeer(limitMs: Long) {
    absence?.cancel()
    absence = scope.launch {
      delay(limitMs)
      finish(CallEnd.LOST)
    }
  }

  // --- Systeme (casque, voiture, appel de l'operateur) ---

  override fun onTelecomAnswer() {
    if (snapshot.phase == CallPhase.INCOMING) host.onAnswerRequested(this)
  }

  override fun onTelecomDisconnect() = hangUp()

  override fun onTelecomRoutes(current: CallRoute, available: List<CallRoute>, bluetoothName: String) {
    if (!snapshot.isActive) return
    engine.follow(current)
    snapshot = snapshot.copy(route = current, routes = available, bluetoothName = bluetoothName)
  }

  override fun onTelecomMuted(muted: Boolean) = setMuted(muted)

  /** Android n'accepte que ces quatre raisons. */
  private fun disconnectCause(reason: String): Int = when (reason) {
    CallEnd.DECLINED -> if (credentials.isCaller) DisconnectCause.REMOTE else DisconnectCause.REJECTED
    CallEnd.CANCELLED, CallEnd.NO_ANSWER -> if (credentials.isCaller) DisconnectCause.LOCAL else DisconnectCause.MISSED
    CallEnd.HANGUP, CallEnd.MAX_DURATION -> DisconnectCause.LOCAL
    else -> DisconnectCause.REMOTE
  }

  private companion object {
    const val HTTP_UNAUTHORIZED = 401
    const val HTTP_NOT_FOUND = 404
    const val SYNC_RINGING_MS = 2_000L
    const val SYNC_TALKING_MS = 15_000L
    const val ACCEPT_RETRY_MS = 1_000L

    /** Decroche, mais l'autre n'arrive pas dans la conversation. */
    const val PEER_ARRIVAL_MS = 20_000L

    /** L'autre a coupe sans raccrocher : Agora a deja attendu une vingtaine de secondes. */
    const val PEER_RETURN_MS = 15_000L
    const val OWN_RETURN_MS = 40_000L
    const val END_LIMIT_MS = 15_000L
    const val LOCK_MARGIN_SECONDS = 120
  }
}

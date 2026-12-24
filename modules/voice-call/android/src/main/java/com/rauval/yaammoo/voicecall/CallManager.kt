package com.rauval.yaammoo.voicecall

import android.Manifest
import android.app.ActivityManager
import android.app.KeyguardManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.media.AudioManager
import android.os.Build
import android.os.PowerManager
import android.util.Log
import androidx.core.content.ContextCompat
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/**
 * Le SEUL appel du telephone, et tout ce qui l'affiche : ecran, notification, service, app.
 * Vit autant que le processus, avec ou sans JavaScript. Fil principal uniquement.
 */
internal object CallManager : CallSession.Host {
  private const val TAG = "VoiceCall"

  /** Le temps de lire « Appel refuse », « Pas de reponse »… avant que l'ecran se ferme. */
  private const val RESULT_MS = 1_800L

  /** Delai laisse a l'ecran d'appel pour s'afficher avant de se rabattre sur la banniere. */
  private const val OPENING_MS = 1_500L
  private const val HANDLED_LIMIT = 20

  private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
  private val listeners = LinkedHashSet<(CallSnapshot) -> Unit>()

  /** Appels deja traites : le meme arrive par Firebase ET par l'app quand elle est ouverte. */
  private val handled = ArrayDeque<String>()
  private var context: Context? = null
  private var session: CallSession? = null
  private var service: CallService? = null
  private var serviceStarted = false
  private var opening: Job? = null
  private var closing: Job? = null

  @Volatile
  var snapshot = CallSnapshot()
    private set

  /** Previent l'app (JavaScript) quand Firebase change l'adresse de ce telephone. */
  var onNewToken: ((String) -> Unit)? = null

  /** Appel dont l'annonce de fin est en route : le service reste en vie jusque-la. */
  private var ending: CallSession? = null
  val isEnding: Boolean get() = ending != null

  /** L'ecran d'appel devant la personne, s'il y en a un. */
  private var screen: Any? = null

  /** L'ecran d'appel est affiche ou en train de s'ouvrir : pas de banniere par-dessus. */
  val quiet: Boolean get() = screen != null || opening?.isActive == true

  fun addListener(listener: (CallSnapshot) -> Unit) {
    listeners.add(listener)
  }

  fun removeListener(listener: (CallSnapshot) -> Unit) {
    listeners.remove(listener)
  }

  // --- Debut ---

  /** @return faux si ce telephone est deja en appel, ou si le micro n'est pas autorise. */
  fun startOutgoing(context: Context, credentials: CallCredentials): Boolean {
    if (isBusy(context)) return false
    if (!canUseMicrophone(context)) return false
    openScreen(context)
    newSession(context, credentials).startOutgoing()
    startService(context)
    return true
  }

  /** Appel recu, par Firebase ou par l'app ouverte. Ignore s'il n'est pas pour ce compte. */
  fun receive(context: Context, credentials: CallCredentials) {
    val config = CallConfig(context)
    if (credentials.isCaller || credentials.userId != config.userId) return
    if (credentials.callId in handled) return
    val visible = isAppVisible(context)
    // Rien ne pourrait s'afficher : se taire, l'appelant se verra proposer le telephone.
    if (!visible && !CallNotifications(context).canShowIncoming()) return
    if (isBusy(context)) {
      remember(credentials.callId)
      scope.launch { CallApi(config, credentials).end(CallEnd.BUSY) }
      return
    }
    if (visible) openScreen(context)
    newSession(context, credentials).startIncoming()
    startService(context)
  }

  private fun newSession(context: Context, credentials: CallCredentials): CallSession {
    // L'ecran d'un appel termine peut etre encore la : il passe au nouvel appel sans se fermer.
    closing?.cancel()
    closing = null
    this.context = context.applicationContext
    remember(credentials.callId)
    return CallSession(context.applicationContext, credentials, scope, this).also { session = it }
  }

  private fun remember(callId: String) {
    if (callId in handled) return
    handled.addLast(callId)
    if (handled.size > HANDLED_LIMIT) handled.removeFirst()
  }

  // --- Pendant l'appel ---

  fun answer() {
    session?.answer()
  }

  /** Micro refuse au moment de repondre : personne ne s'entendrait, l'appel se termine. */
  fun microphoneRefused() {
    session?.finish(CallEnd.MICROPHONE)
  }

  /** Refuser, annuler ou raccrocher, selon le moment. @param callId pour ne pas finir un autre appel. */
  fun hangUp(callId: String? = null) {
    if (callId == null || callId == session?.credentials?.callId) session?.hangUp()
  }

  fun silenceRinger() {
    session?.silenceRinger()
  }

  fun toggleMuted() {
    session?.setMuted(!snapshot.muted)
  }

  /** Sortie suivante : oreille, haut-parleur, puis casque ou voiture s'il y en a. */
  fun nextRoute() {
    val routes = snapshot.routes
    if (routes.size < 2) return
    session?.setRoute(routes[(routes.indexOf(snapshot.route) + 1) % routes.size])
  }

  fun onServerState(state: ServerCallState) {
    session?.onServerState(state)
  }

  /** Passage a l'app Telephone : l'appel par internet s'arrete et son ecran se ferme. */
  fun dismiss() {
    session?.hangUp()
    close()
  }

  /** Deconnexion : l'appel appartenait au compte qui s'en va. */
  fun signOut() {
    session?.hangUp()
  }

  /** Ferme l'ecran d'un appel termine. Sans effet pendant un appel. */
  fun close() {
    if (snapshot.isActive) return
    closing?.cancel()
    closing = null
    session = null
    if (snapshot.phase != CallPhase.IDLE) publish(CallSnapshot())
  }

  // --- Evenements de l'appel ---

  override fun onSnapshot(session: CallSession) {
    if (session !== this.session) return
    val ended = session.snapshot.phase == CallPhase.ENDED && snapshot.phase != CallPhase.ENDED
    if (ended) ending = session
    publish(session.snapshot)
    // Avec un repli par telephone, l'ecran attend la decision de la personne.
    if (ended && snapshot.phoneFallback == null) {
      closing = scope.launch {
        delay(RESULT_MS)
        close()
      }
    }
  }

  override fun onAnswerRequested(session: CallSession) {
    val context = context ?: return
    if (canUseMicrophone(context)) {
      session.answer()
      openScreen(context)
    } else {
      // Seul l'ecran peut demander le micro.
      present(context, CallActivity.answerIntent(context, session.credentials.callId))
    }
  }

  override fun onEndSent(session: CallSession) {
    if (session !== ending) return
    ending = null
    if (!snapshot.isActive) stopService()
  }

  private fun publish(value: CallSnapshot) {
    snapshot = value
    display()
    listeners.toList().forEach { it(value) }
  }

  // --- Service et notification ---

  private fun startService(context: Context) {
    if (!snapshot.isActive) return
    serviceStarted = CallService.start(context.applicationContext)
    display()
  }

  fun attach(service: CallService) {
    this.service = service
  }

  fun detach(service: CallService) {
    if (this.service === service) this.service = null
  }

  private fun stopService() {
    service?.stopSelf()
    serviceStarted = false
  }

  private fun display() {
    val context = context ?: return
    val running = service
    when {
      running != null -> if (snapshot.isActive) running.show(snapshot, quiet) else running.hide()
      // Le service demarre : il affichera l'appel lui-meme.
      serviceStarted -> Unit
      snapshot.isActive -> CallNotifications(context).post(snapshot, quiet)
      else -> CallNotifications(context).cancel()
    }
  }

  // --- Ecran ---

  fun screenShown(screen: Any) {
    this.screen = screen
    opening?.cancel()
    display()
  }

  /** Un ancien ecran qui finit de se fermer ne cache pas celui du nouvel appel. */
  fun screenHidden(screen: Any) {
    if (this.screen !== screen) return
    this.screen = null
    display()
  }

  fun openScreen(context: Context) = present(context, CallActivity.intent(context))

  private fun present(context: Context, intent: Intent) {
    opening?.cancel()
    opening = scope.launch {
      delay(OPENING_MS)
      // Android a bloque l'ouverture : la banniere « appel entrant » prend le relais.
      opening = null
      display()
    }
    runCatching { context.startActivity(intent) }.onFailure { Log.w(TAG, "Ecran d'appel non ouvert", it) }
  }

  // --- Etat du telephone ---

  /** Deja en appel, dans l'app ou avec l'operateur. */
  fun isBusy(context: Context): Boolean {
    if (snapshot.isActive) return true
    val mode = (context.getSystemService(Context.AUDIO_SERVICE) as AudioManager).mode
    // Avant Android 12, une app fermee brutalement peut laisser ce mode « conversation » actif :
    // s'y fier bloquerait tous les appels.
    val otherApp = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && mode == AudioManager.MODE_IN_COMMUNICATION
    return mode == AudioManager.MODE_IN_CALL || otherApp
  }

  fun canUseMicrophone(context: Context): Boolean =
    ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED

  private fun isAppVisible(context: Context): Boolean {
    val state = ActivityManager.RunningAppProcessInfo()
    ActivityManager.getMyMemoryState(state)
    val keyguard = context.getSystemService(Context.KEYGUARD_SERVICE) as KeyguardManager
    val power = context.getSystemService(Context.POWER_SERVICE) as PowerManager
    return state.importance == ActivityManager.RunningAppProcessInfo.IMPORTANCE_FOREGROUND &&
      power.isInteractive && !keyguard.isKeyguardLocked
  }
}

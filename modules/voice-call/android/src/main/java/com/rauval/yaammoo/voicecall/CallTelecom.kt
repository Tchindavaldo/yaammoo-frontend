package com.rauval.yaammoo.voicecall

import android.content.Context
import android.net.Uri
import android.os.Build
import android.telecom.DisconnectCause
import android.util.Log
import androidx.annotation.RequiresApi
import androidx.core.telecom.CallAttributesCompat
import androidx.core.telecom.CallControlResult
import androidx.core.telecom.CallControlScope
import androidx.core.telecom.CallEndpointCompat
import androidx.core.telecom.CallsManager
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/**
 * L'appel declare au systeme (Telecom). Android choisit alors la sortie du son (oreille,
 * casque, voiture), transmet les boutons du casque ou de la montre, et ne melange pas notre
 * appel avec un appel de l'operateur : si la personne decroche celui-ci, le notre se termine.
 *
 * FACULTATIF : Android 7, ou un telephone qui refuse, garde l'appel avec les sorties gerees
 * par Agora ([ready] reste faux). Fil principal uniquement.
 */
internal class CallTelecom(private val context: Context, private val listener: Listener) {

  interface Listener {
    /** Decroche depuis un casque, une montre ou la voiture. */
    fun onTelecomAnswer()

    /** Raccroche depuis un casque, ou appel de l'operateur decroche. */
    fun onTelecomDisconnect()
    fun onTelecomRoutes(current: CallRoute, available: List<CallRoute>, bluetoothName: String)
    fun onTelecomMuted(muted: Boolean)
  }

  /** Demandes a transmettre dans l'ordre ; elles attendent que le systeme ait pris l'appel. */
  private sealed interface Order {
    data object Answer : Order
    data object Active : Order
    class Route(val route: CallRoute) : Order
    class End(val cause: Int) : Order
  }

  // Portee a part : la fin de l'appel doit partir au systeme APRES la fermeture de la session.
  private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
  private val orders = Channel<Order>(Channel.UNLIMITED)
  private var job: Job? = null
  private var ended = false
  private var current: CallEndpointCompat? = null
  private var available: List<CallEndpointCompat> = emptyList()

  /** Le systeme a pris l'appel : lui seul choisit la sortie du son. */
  var ready = false
    private set

  fun start(credentials: CallCredentials, peerName: String) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O || job != null) return
    job = scope.launch {
      try {
        addCall(credentials, peerName)
      } catch (cancelled: CancellationException) {
        throw cancelled
      } catch (error: Throwable) {
        Log.w(TAG, "Telecom indisponible, l'appel continue sans lui", error)
      } finally {
        ready = false
      }
    }
  }

  fun answer() = send(Order.Answer)

  /** L'autre a decroche. */
  fun active() = send(Order.Active)

  fun route(route: CallRoute) = send(Order.Route(route))

  /** @param cause un code de [DisconnectCause] (LOCAL, REMOTE, REJECTED ou MISSED). */
  fun end(cause: Int) {
    if (ended) return
    send(Order.End(cause))
    ended = true
    orders.close()
    scope.launch {
      delay(END_LIMIT_MS)
      job?.cancel()
    }
  }

  private fun send(order: Order) {
    if (!ended && job != null) orders.trySend(order)
  }

  @RequiresApi(Build.VERSION_CODES.O)
  private suspend fun addCall(credentials: CallCredentials, peerName: String) {
    val manager = CallsManager(context)
    manager.registerAppWithTelecom(CallsManager.CAPABILITY_BASELINE)
    val attributes = CallAttributesCompat(
      displayName = peerName,
      address = Uri.fromParts("sip", credentials.callId, null),
      direction = if (credentials.isCaller) CallAttributesCompat.DIRECTION_OUTGOING else CallAttributesCompat.DIRECTION_INCOMING,
      callType = CallAttributesCompat.CALL_TYPE_AUDIO_CALL,
      // Pas de mise en attente : un appel de l'operateur decroche termine le notre.
      callCapabilities = 0,
    )
    manager.addCall(
      attributes,
      onAnswer = { notify { listener.onTelecomAnswer() } },
      onDisconnect = { notify { listener.onTelecomDisconnect() } },
      onSetActive = { },
      onSetInactive = { notify { listener.onTelecomDisconnect() } },
    ) {
      ready = true
      launch { availableEndpoints.collect { available = it; publishRoutes() } }
      launch { currentCallEndpoint.collect { current = it; publishRoutes() } }
      launch {
        var last = false
        isMuted.collect { muted ->
          if (muted != last) {
            last = muted
            notify { listener.onTelecomMuted(muted) }
          }
        }
      }
      launch { for (order in orders) execute(order) }
    }
  }

  private suspend fun CallControlScope.execute(order: Order) {
    val result = when (order) {
      Order.Answer -> answer(CallAttributesCompat.CALL_TYPE_AUDIO_CALL)
      Order.Active -> setActive()
      is Order.Route -> requestEndpointChange(available.firstOrNull { it.route() == order.route } ?: return)
      is Order.End -> disconnect(DisconnectCause(order.cause))
    }
    if (result is CallControlResult.Error) {
      Log.w(TAG, "Telecom a refuse ${order.javaClass.simpleName} (${result.errorCode})")
    }
  }

  private fun publishRoutes() {
    val endpoint = current ?: return
    val route = endpoint.route() ?: return
    val bluetooth = endpoint.takeIf { route == CallRoute.BLUETOOTH }
      ?: available.firstOrNull { it.route() == CallRoute.BLUETOOTH }
    val routes = (available.mapNotNull { it.route() } + route).distinct().sorted()
    notify { listener.onTelecomRoutes(route, routes, bluetooth?.name?.toString().orEmpty()) }
  }

  private fun CallEndpointCompat.route(): CallRoute? = when (type) {
    CallEndpointCompat.TYPE_EARPIECE -> CallRoute.EARPIECE
    CallEndpointCompat.TYPE_SPEAKER -> CallRoute.SPEAKER
    CallEndpointCompat.TYPE_BLUETOOTH -> CallRoute.BLUETOOTH
    CallEndpointCompat.TYPE_WIRED_HEADSET -> CallRoute.HEADSET
    else -> null
  }

  /** Rien ne remonte apres la fin demandee par la session. */
  private inline fun notify(event: () -> Unit) {
    if (!ended) event()
  }

  private companion object {
    const val TAG = "VoiceCall"
    const val END_LIMIT_MS = 5_000L
  }
}

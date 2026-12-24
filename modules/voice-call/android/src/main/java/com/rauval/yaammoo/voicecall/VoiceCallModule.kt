package com.rauval.yaammoo.voicecall

import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import com.google.firebase.messaging.FirebaseMessaging
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import org.json.JSONObject

/** Ce que l'app donne au module, garde sur le telephone pour sonner app fermee. */
class CallConfigRecord : Record {
  @Field
  val apiUrl: String = ""

  @Field
  val appVersion: String = ""

  @Field
  val deviceId: String = ""

  /** Compte connecte ; null a la deconnexion. */
  @Field
  val userId: String? = null

  @Field
  val labels: Map<String, String> = emptyMap()

  @Field
  val theme: Map<String, Int> = emptyMap()
}

/**
 * Pont entre l'app (JavaScript) et l'appel. L'app cree l'appel aupres du serveur et confie le
 * reste ici : l'appel vit dans [CallManager], meme quand le JavaScript ne tourne pas.
 */
class VoiceCallModule : Module() {
  private val main = Handler(Looper.getMainLooper())
  private val context: Context get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()
  private val onSnapshot: (CallSnapshot) -> Unit = { sendEvent(CALL_STATE, it.toMap()) }
  private val onToken: (String) -> Unit = { sendEvent(PUSH_TOKEN, mapOf("token" to it)) }

  override fun definition() = ModuleDefinition {
    Name("VoiceCall")

    Events(CALL_STATE, PUSH_TOKEN)

    OnCreate {
      main.post {
        CallManager.addListener(onSnapshot)
        CallManager.onNewToken = onToken
      }
    }

    OnDestroy {
      main.post {
        CallManager.removeListener(onSnapshot)
        if (CallManager.onNewToken === onToken) CallManager.onNewToken = null
      }
    }

    AsyncFunction("configure") { values: CallConfigRecord ->
      CallConfig.save(context, values)
      if (values.userId.isNullOrEmpty()) CallManager.signOut()
    }.runOnQueue(Queues.MAIN)

    // null : les notifications sont coupees, ce telephone ne pourrait pas sonner.
    AsyncFunction("getPushToken") { promise: Promise ->
      if (CallNotifications(context).canShowIncoming()) {
        FirebaseMessaging.getInstance().token.addOnCompleteListener { task ->
          if (task.isSuccessful) {
            promise.resolve(task.result)
          } else {
            promise.reject("ERR_CALL_TOKEN", "Adresse Firebase indisponible", task.exception)
          }
        }
      } else {
        promise.resolve(null)
      }
    }

    Function("getState") {
      CallManager.snapshot.toMap()
    }

    // Deja en appel, dans l'app ou avec l'operateur.
    Function("isBusy") {
      CallManager.isBusy(context)
    }

    // Faux si l'appel n'a pas pu partir (deja en appel, micro refuse, donnees illisibles).
    AsyncFunction("startOutgoing") { values: Map<String, String> ->
      val credentials = CallCredentials.from(values)
      credentials != null && CallManager.startOutgoing(context, credentials)
    }.runOnQueue(Queues.MAIN)

    // Appel appris par l'app ouverte, au cas ou Firebase tarde ou manque.
    AsyncFunction("receiveIncoming") { values: Map<String, String> ->
      CallCredentials.from(values)?.let { CallManager.receive(context, it) }
      Unit
    }.runOnQueue(Queues.MAIN)

    // Etat recu par le socket de l'app : plus rapide que le prochain signe de vie.
    AsyncFunction("updateState") { state: String ->
      ServerCallState.from(JSONObject(state))?.let { CallManager.onServerState(it) }
      Unit
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("showCallScreen") {
      if (CallManager.snapshot.phase != CallPhase.IDLE) CallManager.openScreen(context)
    }.runOnQueue(Queues.MAIN)

    // Android 14+ : sans cette autorisation, un appel recu telephone verrouille arrive en banniere.
    Function("canUseFullScreen") {
      val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
      Build.VERSION.SDK_INT < Build.VERSION_CODES.UPSIDE_DOWN_CAKE || manager.canUseFullScreenIntent()
    }

    AsyncFunction("openFullScreenSettings") {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
        val settings = Intent(
          Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT,
          Uri.fromParts("package", context.packageName, null),
        )
        context.startActivity(settings.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
      }
    }.runOnQueue(Queues.MAIN)
  }

  private companion object {
    const val CALL_STATE = "onCallState"
    const val PUSH_TOKEN = "onPushToken"
  }
}

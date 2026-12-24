package com.rauval.yaammoo.voicecall

import android.os.Handler
import android.os.Looper
import com.google.firebase.messaging.RemoteMessage
import expo.modules.notifications.service.ExpoFirebaseMessagingService
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

/**
 * Messages Firebase de l'app : un appel fait sonner le telephone, tout le reste va a
 * expo-notifications comme avant. Fonctionne app fermee, sans demarrer le JavaScript.
 */
class CallMessagingService : ExpoFirebaseMessagingService() {

  override fun onMessageReceived(remoteMessage: RemoteMessage) {
    if (remoteMessage.data["type"] != "call") {
      super.onMessageReceived(remoteMessage)
      return
    }
    val credentials = CallCredentials.from(remoteMessage.data) ?: return
    val context = applicationContext
    val taken = CountDownLatch(1)
    Handler(Looper.getMainLooper()).post {
      try {
        CallManager.receive(context, credentials)
      } finally {
        taken.countDown()
      }
    }
    // Firebase tient le telephone eveille pendant cette methode seulement : on attend que
    // l'appel ait pris son propre verrou.
    taken.await(HANDOVER_SECONDS, TimeUnit.SECONDS)
  }

  /** Android a change l'adresse de ce telephone : l'app la redonne au serveur. */
  override fun onNewToken(token: String) {
    super.onNewToken(token)
    Handler(Looper.getMainLooper()).post { CallManager.onNewToken?.invoke(token) }
  }

  private companion object {
    const val HANDOVER_SECONDS = 5L
  }
}

package com.rauval.yaammoo.voicecall

import android.Manifest
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.os.IBinder
import android.util.Log
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat

/**
 * Garde l'appel en vie : app en arriere-plan, ecran eteint, ou app retiree des recents.
 * Android l'exige pour utiliser le micro hors de l'ecran, avec une notification visible.
 */
class CallService : Service() {
  private lateinit var notifications: CallNotifications
  private var shown: Any? = null

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onCreate() {
    super.onCreate()
    notifications = CallNotifications(this)
    CallManager.attach(this)
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    // Toujours s'afficher, meme si l'appel est deja fini : Android arrete l'app sinon.
    shown = null
    show(CallManager.snapshot, CallManager.quiet)
    if (!CallManager.snapshot.isActive) {
      hide()
      if (!CallManager.isEnding) stopSelf()
    }
    // Un appel ne se relance pas : si Android tue l'app, il est perdu.
    return START_NOT_STICKY
  }

  override fun onDestroy() {
    CallManager.detach(this)
    super.onDestroy()
  }

  internal fun show(snapshot: CallSnapshot, quiet: Boolean) {
    val talking = snapshot.phase == CallPhase.CONNECTING || snapshot.phase == CallPhase.CONNECTED ||
      snapshot.phase == CallPhase.OUTGOING
    // Reafficher la meme notification ferait redescendre la banniere a chaque detail.
    val key = listOf(
      snapshot.credentials?.callId, snapshot.phase, snapshot.remoteRinging, snapshot.unreachable,
      snapshot.connectedAt, quiet, talking,
    )
    if (key == shown) return
    shown = key
    val notification = notifications.build(snapshot, quiet)
    val microphone = talking &&
      ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED
    val types = if (microphone) TYPE_CALL or TYPE_MICROPHONE else TYPE_CALL
    try {
      ServiceCompat.startForeground(this, CallNotifications.ID, notification, types)
    } catch (error: RuntimeException) {
      Log.w(TAG, "Service d'appel refuse avec le micro", error)
      showWithoutMicrophone(snapshot, quiet)
    }
  }

  /** Android peut refuser le type « micro » hors ecran : l'appel garde le type « telephone ». */
  private fun showWithoutMicrophone(snapshot: CallSnapshot, quiet: Boolean) {
    try {
      ServiceCompat.startForeground(this, CallNotifications.ID, notifications.build(snapshot, quiet), TYPE_CALL)
    } catch (error: RuntimeException) {
      Log.w(TAG, "Service d'appel refuse, notification seule", error)
      notifications.post(snapshot, quiet)
    }
  }

  /** Appel fini : la notification part tout de suite, le service attend l'annonce au serveur. */
  internal fun hide() {
    shown = null
    ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
    notifications.cancel()
  }

  internal companion object {
    private const val TAG = "VoiceCall"
    private const val TYPE_CALL = ServiceInfo.FOREGROUND_SERVICE_TYPE_PHONE_CALL
    private const val TYPE_MICROPHONE = ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE

    /** @return faux si Android interdit le service a cet instant (app en arriere-plan). */
    fun start(context: Context): Boolean = try {
      ContextCompat.startForegroundService(context, Intent(context, CallService::class.java))
      true
    } catch (error: RuntimeException) {
      Log.w(TAG, "Service d'appel impossible a demarrer", error)
      false
    }
  }
}

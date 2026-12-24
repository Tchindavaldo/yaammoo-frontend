package com.rauval.yaammoo.voicecall

import android.app.Notification
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationChannelCompat
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.app.Person

/**
 * Notification de l'appel, au format « appel » d'Android (Repondre / Refuser / Raccrocher).
 * Appel entrant, app fermee : c'est elle qui ouvre l'ecran d'appel sur un telephone
 * verrouille, ou qui descend en banniere si Android refuse le plein ecran.
 */
internal class CallNotifications(private val context: Context) {
  private val manager = NotificationManagerCompat.from(context)
  private val config = CallConfig(context)

  /** Un appel entrant peut-il s'afficher ? Sinon ce telephone ne doit pas sonner dans le vide. */
  fun canShowIncoming(): Boolean {
    createChannels()
    if (!manager.areNotificationsEnabled()) return false
    val channel = manager.getNotificationChannelCompat(CHANNEL_INCOMING) ?: return true
    return channel.importance != NotificationManagerCompat.IMPORTANCE_NONE
  }

  /**
   * @param quiet l'ecran d'appel est deja devant : la banniere par-dessus serait de trop.
   * @param plain sans le format « appel », qu'Android reserve a un service ou au plein ecran.
   */
  fun build(snapshot: CallSnapshot, quiet: Boolean, plain: Boolean = false): Notification {
    createChannels()
    val alert = snapshot.phase == CallPhase.INCOMING && !quiet
    val builder = NotificationCompat.Builder(context, if (alert) CHANNEL_INCOMING else CHANNEL_ONGOING)
      .setSmallIcon(R.drawable.voice_call_ic_call)
      .setContentTitle(name(snapshot))
      .setContentText(CallText(config).status(snapshot))
      .setContentIntent(open(CallActivity.intent(context), REQUEST_OPEN))
      .setCategory(NotificationCompat.CATEGORY_CALL)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setPriority(if (alert) NotificationCompat.PRIORITY_MAX else NotificationCompat.PRIORITY_LOW)
      .setColor(config.color(CallColor.ACCENT))
      .setOngoing(true)
      .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
    if (alert) {
      builder.setFullScreenIntent(open(CallActivity.intent(context), REQUEST_FULL_SCREEN), true)
    }
    if (snapshot.connectedAt > 0) {
      builder.setWhen(snapshot.connectedAt).setShowWhen(true).setUsesChronometer(true)
    }
    val callId = snapshot.credentials?.callId
    if (callId != null && snapshot.isActive) {
      if (plain) addButtons(builder, snapshot, callId) else builder.setStyle(style(snapshot, callId))
    }
    return builder.build()
  }

  /** Repli quand Android refuse le service : la notification seule porte l'appel. */
  @Suppress("MissingPermission")
  fun post(snapshot: CallSnapshot, quiet: Boolean) {
    if (!manager.areNotificationsEnabled()) return
    runCatching { manager.notify(ID, build(snapshot, quiet)) }
      .onFailure { runCatching { manager.notify(ID, build(snapshot, quiet, plain = true)) } }
  }

  fun cancel() = manager.cancel(ID)

  private fun style(snapshot: CallSnapshot, callId: String): NotificationCompat.CallStyle {
    val person = Person.Builder().setName(name(snapshot)).setImportant(true).build()
    val style = if (snapshot.phase == CallPhase.INCOMING) {
      NotificationCompat.CallStyle.forIncomingCall(person, endIntent(callId), answerIntent(callId))
    } else {
      NotificationCompat.CallStyle.forOngoingCall(person, endIntent(callId))
    }
    return style
      .setAnswerButtonColorHint(config.color(CallColor.ANSWER))
      .setDeclineButtonColorHint(config.color(CallColor.DANGER))
  }

  private fun addButtons(builder: NotificationCompat.Builder, snapshot: CallSnapshot, callId: String) {
    val incoming = snapshot.phase == CallPhase.INCOMING
    val end = if (incoming) CallLabel.DECLINE else CallLabel.HANG_UP
    builder.addAction(R.drawable.voice_call_ic_hang_up, config.label(end), endIntent(callId))
    if (incoming) builder.addAction(R.drawable.voice_call_ic_call, config.label(CallLabel.ANSWER), answerIntent(callId))
  }

  /** Repondre passe par l'ecran : lui seul peut demander le micro. */
  private fun answerIntent(callId: String): PendingIntent =
    open(CallActivity.answerIntent(context, callId), REQUEST_ANSWER)

  private fun endIntent(callId: String): PendingIntent =
    PendingIntent.getBroadcast(context, REQUEST_END, CallActionReceiver.endIntent(context, callId), FLAGS)

  /** Jamais vide : Android refuse une personne sans nom. */
  private fun name(snapshot: CallSnapshot): String =
    snapshot.credentials?.let(config::peerName) ?: config.label(CallLabel.ONGOING)

  private fun open(intent: Intent, request: Int): PendingIntent =
    PendingIntent.getActivity(context, request, intent, FLAGS)

  /**
   * Sans son ni vibration de canal : la sonnerie vient de [CallRinger], qui s'arrete des que
   * la personne repond (le son d'un canal, lui, irait jusqu'au bout).
   */
  private fun createChannels() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    fun channel(id: String, importance: Int, label: CallLabel) =
      NotificationChannelCompat.Builder(id, importance)
        .setName(config.label(label))
        .setSound(null, null)
        .setVibrationEnabled(false)
        .setShowBadge(false)
        .build()
    manager.createNotificationChannelsCompat(
      listOf(
        channel(CHANNEL_INCOMING, NotificationManagerCompat.IMPORTANCE_HIGH, CallLabel.CHANNEL_INCOMING),
        channel(CHANNEL_ONGOING, NotificationManagerCompat.IMPORTANCE_LOW, CallLabel.CHANNEL_ONGOING),
      ),
    )
  }

  companion object {
    /** Une seule notification d'appel a la fois, distincte de celles de l'app. */
    const val ID = 7_110

    private const val CHANNEL_INCOMING = "yaammoo_calls_incoming"
    private const val CHANNEL_ONGOING = "yaammoo_calls_ongoing"
    private const val REQUEST_OPEN = 1
    private const val REQUEST_FULL_SCREEN = 2
    private const val REQUEST_ANSWER = 3
    private const val REQUEST_END = 4
    private const val FLAGS = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
  }
}

package com.rauval.yaammoo.voicecall

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** Bouton « Refuser » ou « Raccrocher » de la notification : rien ne s'ouvre. */
class CallActionReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action == ACTION_END) CallManager.hangUp(intent.getStringExtra(EXTRA_CALL_ID))
  }

  internal companion object {
    private const val ACTION_END = "com.rauval.yaammoo.voicecall.END"
    private const val EXTRA_CALL_ID = "callId"

    fun endIntent(context: Context, callId: String): Intent =
      Intent(context, CallActionReceiver::class.java).setAction(ACTION_END).putExtra(EXTRA_CALL_ID, callId)
  }
}

package com.rauval.yaammoo.voicecall

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioManager
import android.media.Ringtone
import android.media.RingtoneManager
import android.os.Build
import android.os.VibrationAttributes
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.util.Log
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

/**
 * Sonnerie du telephone APPELE : celle que la personne a choisie dans ses reglages, a son
 * volume. Mode vibreur : vibration seule. Mode silencieux : rien, l'ecran s'affiche quand
 * meme. « Ne pas deranger » est applique par Android (usage « sonnerie »).
 */
internal class CallRinger(private val context: Context) {
  private val audio = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
  private val attributes = AudioAttributes.Builder()
    .setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE)
    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
    .build()
  private var sound: Job? = null
  private var ringtone: Ringtone? = null
  private var vibrator: Vibrator? = null

  fun start(scope: CoroutineScope) {
    if (sound != null || vibrator != null) return
    val mode = audio.ringerMode
    if (mode == AudioManager.RINGER_MODE_NORMAL) sound = scope.launch { play() }
    if (mode != AudioManager.RINGER_MODE_SILENT) vibrate()
  }

  /** Aussi appele par une touche de volume : on se tait, l'appel continue de s'afficher. */
  fun stop() {
    sound?.cancel()
    sound = null
    runCatching { ringtone?.stop() }
    ringtone = null
    runCatching { vibrator?.cancel() }
    vibrator = null
  }

  private suspend fun play() {
    // Ouvrir le fichier de la sonnerie peut bloquer : jamais sur le fil principal.
    val tone = withContext(Dispatchers.IO) {
      runCatching {
        RingtoneManager.getActualDefaultRingtoneUri(context, RingtoneManager.TYPE_RINGTONE)
          ?.let { RingtoneManager.getRingtone(context, it) }
          ?.also { it.audioAttributes = attributes }
      }.onFailure { Log.w(TAG, "Sonnerie indisponible", it) }.getOrNull()
    } ?: return
    ringtone = tone
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
      tone.isLooping = true
      tone.play()
      return
    }
    // Avant Android 9, une sonnerie ne sait pas se repeter seule.
    while (true) {
      if (!tone.isPlaying) tone.play()
      delay(REPLAY_CHECK_MS)
    }
  }

  private fun vibrate() {
    val device = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      (context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as VibratorManager).defaultVibrator
    } else {
      @Suppress("DEPRECATION")
      context.getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
    }
    if (!device.hasVibrator()) return
    vibrator = device
    runCatching {
      when {
        Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU -> device.vibrate(
          VibrationEffect.createWaveform(PATTERN, 0),
          VibrationAttributes.createForUsage(VibrationAttributes.USAGE_RINGTONE),
        )
        Build.VERSION.SDK_INT >= Build.VERSION_CODES.O -> {
          @Suppress("DEPRECATION")
          device.vibrate(VibrationEffect.createWaveform(PATTERN, 0), attributes)
        }
        else -> {
          @Suppress("DEPRECATION")
          device.vibrate(PATTERN, 0, attributes)
        }
      }
    }.onFailure { Log.w(TAG, "Vibration indisponible", it) }
  }

  private companion object {
    const val TAG = "VoiceCall"
    const val REPLAY_CHECK_MS = 1_000L

    /** Attente, vibration, pause (ms), repete jusqu'a la reponse. */
    val PATTERN = longArrayOf(0, 1_000, 1_000)
  }
}

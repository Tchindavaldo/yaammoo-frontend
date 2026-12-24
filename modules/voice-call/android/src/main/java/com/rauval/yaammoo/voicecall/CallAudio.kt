package com.rauval.yaammoo.voicecall

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.media.MediaPlayer
import android.net.wifi.WifiManager
import android.os.Build
import android.os.PowerManager
import android.util.Log

private const val TAG = "VoiceCall"

/**
 * Priorite du son : la musique ou la video en cours se met en pause pendant l'appel, et
 * reprend apres. Une perte de priorite est ignoree : l'appel ne se coupe jamais pour ca
 * (un appel de l'operateur passe par Telecom).
 */
internal class CallAudioFocus(context: Context) {
  private val audio = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
  private val ignored = AudioManager.OnAudioFocusChangeListener { }
  private var release: (() -> Unit)? = null

  fun ring() = request(
    AudioManager.AUDIOFOCUS_GAIN_TRANSIENT,
    AudioManager.STREAM_RING,
    AudioAttributes.USAGE_NOTIFICATION_RINGTONE,
    AudioAttributes.CONTENT_TYPE_SONIFICATION,
  )

  fun talk() = request(
    AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_EXCLUSIVE,
    AudioManager.STREAM_VOICE_CALL,
    AudioAttributes.USAGE_VOICE_COMMUNICATION,
    AudioAttributes.CONTENT_TYPE_SPEECH,
  )

  fun release() {
    release?.invoke()
    release = null
  }

  private fun request(gain: Int, stream: Int, usage: Int, content: Int) {
    release()
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val request = AudioFocusRequest.Builder(gain)
        .setAudioAttributes(AudioAttributes.Builder().setUsage(usage).setContentType(content).build())
        .setOnAudioFocusChangeListener(ignored)
        .build()
      audio.requestAudioFocus(request)
      release = { audio.abandonAudioFocusRequest(request) }
    } else {
      @Suppress("DEPRECATION")
      audio.requestAudioFocus(ignored, stream, gain)
      @Suppress("DEPRECATION")
      release = { audio.abandonAudioFocus(ignored) }
    }
  }
}

/**
 * Tonalite d'attente chez l'APPELANT. Elle ne joue que lorsque l'autre telephone sonne
 * vraiment : pas de tonalite = l'appel n'est pas encore arrive. Remplacer le son = remplacer
 * `res/raw/voice_call_ringback.wav` (et le meme fichier cote iOS).
 */
internal class CallRingback(private val context: Context) {
  private var player: MediaPlayer? = null

  fun start() {
    if (player != null) return
    // Son d'appel et non de musique : il sort a l'oreille, au volume de l'appel.
    val attributes = AudioAttributes.Builder()
      .setUsage(AudioAttributes.USAGE_VOICE_COMMUNICATION)
      .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
      .build()
    val audio = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
    player = runCatching {
      MediaPlayer.create(context, R.raw.voice_call_ringback, attributes, audio.generateAudioSessionId())?.apply {
        isLooping = true
        start()
      }
    }.onFailure { Log.w(TAG, "Tonalite d'attente indisponible", it) }.getOrNull()
  }

  fun stop() {
    val current = player ?: return
    player = null
    runCatching { current.stop() }
    current.release()
  }
}

/** L'appel tient ecran eteint, et l'ecran s'eteint contre l'oreille. */
internal class CallLocks(context: Context) {
  private val power = context.getSystemService(Context.POWER_SERVICE) as PowerManager
  private val wifiManager = context.applicationContext.getSystemService(Context.WIFI_SERVICE) as? WifiManager
  private var cpu: PowerManager.WakeLock? = null
  private var wifi: WifiManager.WifiLock? = null
  private var near: PowerManager.WakeLock? = null

  /** @param limitMs securite : le verrou tombe seul si l'appel n'est jamais ferme. */
  fun hold(limitMs: Long) {
    if (cpu != null) return
    cpu = runCatching {
      power.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "yaammoo:call").apply {
        setReferenceCounted(false)
        acquire(limitMs)
      }
    }.getOrNull()
    wifi = runCatching {
      @Suppress("DEPRECATION")
      wifiManager?.createWifiLock(WifiManager.WIFI_MODE_FULL_HIGH_PERF, "yaammoo:call")?.apply {
        setReferenceCounted(false)
        acquire()
      }
    }.getOrNull()
  }

  /** Telephone a l'oreille : l'ecran s'eteint quand le visage est contre lui. */
  fun ear(on: Boolean, limitMs: Long) {
    if (on == (near != null)) return
    if (!on) {
      near?.let { lock -> runCatching { if (lock.isHeld) lock.release() } }
      near = null
      return
    }
    if (!power.isWakeLockLevelSupported(PowerManager.PROXIMITY_SCREEN_OFF_WAKE_LOCK)) return
    near = runCatching {
      power.newWakeLock(PowerManager.PROXIMITY_SCREEN_OFF_WAKE_LOCK, "yaammoo:call-ear").apply {
        setReferenceCounted(false)
        acquire(limitMs)
      }
    }.getOrNull()
  }

  fun release() {
    ear(on = false, limitMs = 0)
    runCatching { cpu?.takeIf { it.isHeld }?.release() }
    runCatching { wifi?.takeIf { it.isHeld }?.release() }
    cpu = null
    wifi = null
  }
}

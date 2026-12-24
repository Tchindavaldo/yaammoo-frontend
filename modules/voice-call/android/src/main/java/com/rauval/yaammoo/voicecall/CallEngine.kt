package com.rauval.yaammoo.voicecall

import android.content.Context
import android.os.Handler
import android.os.Looper
import android.util.Log
import io.agora.rtc2.ChannelMediaOptions
import io.agora.rtc2.Constants
import io.agora.rtc2.IRtcEngineEventHandler
import io.agora.rtc2.RtcEngine
import io.agora.rtc2.RtcEngineConfig

/**
 * La voix, par le SDK Agora (audio seul). Un moteur par appel : cree en rejoignant la
 * conversation, detruit en la quittant, rien ne reste ouvert entre deux appels.
 * Appele et ecoute UNIQUEMENT sur le fil principal.
 */
internal class CallEngine(private val context: Context, private val listener: Listener) {

  interface Listener {
    /** Ce telephone est dans la conversation. */
    fun onEngineJoined()

    /** L'autre telephone y est aussi : on s'entend. */
    fun onPeerJoined()

    /** @param dropped vrai si sa connexion a coupe, faux s'il a raccroche. */
    fun onPeerLeft(dropped: Boolean)

    fun onEngineLink(link: CallLink)

    /** Sortie du son choisie par Agora (utile seulement sans Telecom). */
    fun onEngineRoute(route: CallRoute)

    /** Conversation impossible (jeton refuse, micro indisponible, SDK non charge). */
    fun onEngineFailed()
  }

  private val main = Handler(Looper.getMainLooper())
  private var engine: RtcEngine? = null
  private var joined = false
  private var reconnecting = false
  private var localWeak = false
  private var peerWeak = false
  private var weak = false

  /** @return faux si le SDK ne demarre pas sur ce telephone. */
  fun join(credentials: CallCredentials): Boolean {
    if (engine != null) return true
    // Lu HORS du bloc : dans `apply`, `context` serait celui de RtcEngineConfig, encore vide.
    val app = context.applicationContext
    return try {
      val config = RtcEngineConfig().apply {
        mContext = app
        mAppId = credentials.appId
        mEventHandler = handler
        mChannelProfile = Constants.CHANNEL_PROFILE_COMMUNICATION
        mLogConfig = RtcEngineConfig.LogConfig().apply {
          level = Constants.LogLevel.getValue(Constants.LogLevel.LOG_LEVEL_WARN)
          fileSizeInKB = LOG_SIZE_KB
        }
      }
      val created = RtcEngine.create(config)
      engine = created
      created.enableAudio()
      // Oreille par defaut, comme un appel : le haut-parleur est un choix de la personne.
      created.setDefaultAudioRoutetoSpeakerphone(false)
      val options = ChannelMediaOptions().apply {
        channelProfile = Constants.CHANNEL_PROFILE_COMMUNICATION
        clientRoleType = Constants.CLIENT_ROLE_BROADCASTER
        publishMicrophoneTrack = true
        publishCameraTrack = false
        autoSubscribeAudio = true
        autoSubscribeVideo = false
      }
      val result = created.joinChannel(credentials.token, credentials.channel, credentials.uid, options)
      if (result != 0) Log.w(TAG, "Conversation refusee par le SDK ($result)")
      result == 0
    } catch (error: Throwable) {
      // Une bibliotheque native absente leve une Error, pas une Exception.
      Log.w(TAG, "Moteur vocal indisponible", error)
      false
    }
  }

  fun mute(muted: Boolean) {
    engine?.muteLocalAudioStream(muted)
  }

  /** Suit la sortie choisie par Telecom, qui fait foi (casque, voiture, haut-parleur). */
  fun follow(route: CallRoute) {
    engine?.setRouteInCommunicationMode(route.agora)
  }

  /** Sans Telecom : haut-parleur demande, ou retour a la sortie naturelle (casque, sinon oreille). */
  fun speaker(on: Boolean) {
    engine?.setRouteInCommunicationMode(if (on) CallRoute.SPEAKER.agora else ROUTE_DEFAULT)
  }

  fun leave() {
    val current = engine ?: return
    engine = null
    joined = false
    runCatching {
      current.leaveChannel()
      RtcEngine.destroy()
    }.onFailure { Log.w(TAG, "Fermeture du moteur vocal", it) }
  }

  /** Passe au fil principal, et ignore ce qui arrive apres avoir quitte la conversation. */
  private fun post(event: () -> Unit) {
    main.post { if (engine != null) event() }
  }

  private fun publishLink() {
    listener.onEngineLink(
      when {
        reconnecting -> CallLink.RECONNECTING
        weak -> CallLink.WEAK
        else -> CallLink.GOOD
      },
    )
  }

  private val handler = object : IRtcEngineEventHandler() {
    override fun onJoinChannelSuccess(channel: String?, uid: Int, elapsed: Int) = post {
      joined = true
      listener.onEngineJoined()
    }

    override fun onUserJoined(uid: Int, elapsed: Int) = post { listener.onPeerJoined() }

    override fun onUserOffline(uid: Int, reason: Int) = post {
      listener.onPeerLeft(dropped = reason != Constants.USER_OFFLINE_QUIT)
    }

    override fun onConnectionStateChanged(state: Int, reason: Int) = post {
      when (state) {
        Constants.CONNECTION_STATE_CONNECTED -> {
          reconnecting = false
          publishLink()
        }
        Constants.CONNECTION_STATE_RECONNECTING -> {
          // Avant la premiere connexion, « Connexion… » le dit deja.
          reconnecting = joined
          publishLink()
        }
        Constants.CONNECTION_STATE_FAILED -> {
          Log.w(TAG, "Conversation impossible (raison $reason)")
          listener.onEngineFailed()
        }
      }
    }

    override fun onNetworkQuality(uid: Int, txQuality: Int, rxQuality: Int) {
      val worst = maxOf(quality(txQuality), quality(rxQuality))
      // Le lien de l'AUTRE compte autant : c'est lui qu'on n'entend plus.
      post {
        val sample = worst >= Constants.QUALITY_BAD
        if (uid == 0) localWeak = sample else peerWeak = sample
        val now = localWeak || peerWeak
        if (now != weak) {
          weak = now
          publishLink()
        }
      }
    }

    override fun onAudioRouteChanged(routing: Int) = post {
      listener.onEngineRoute(
        when (routing) {
          Constants.AUDIO_ROUTE_DEFAULT, Constants.AUDIO_ROUTE_EARPIECE -> CallRoute.EARPIECE
          Constants.AUDIO_ROUTE_SPEAKERPHONE, Constants.AUDIO_ROUTE_LOUDSPEAKER, Constants.AUDIO_ROUTE_HDMI -> CallRoute.SPEAKER
          Constants.AUDIO_ROUTE_BLUETOOTH_DEVICE_HFP, Constants.AUDIO_ROUTE_BLUETOOTH_DEVICE_A2DP -> CallRoute.BLUETOOTH
          else -> CallRoute.HEADSET
        },
      )
    }

    override fun onLocalAudioStateChanged(state: Int, reason: Int) = post {
      if (state == Constants.LOCAL_AUDIO_STREAM_STATE_FAILED) Log.w(TAG, "Micro indisponible (raison $reason)")
    }

    override fun onError(err: Int) {
      Log.w(TAG, "Agora $err : ${RtcEngine.getErrorDescription(err)}")
    }
  }

  /** « Inconnu », « non mesure » et « en mesure » ne sont pas une mauvaise connexion. */
  private fun quality(value: Int): Int =
    if (value in Constants.QUALITY_EXCELLENT..Constants.QUALITY_DOWN) value else Constants.QUALITY_UNKNOWN

  private companion object {
    const val TAG = "VoiceCall"
    const val LOG_SIZE_KB = 512
    const val ROUTE_DEFAULT = -1
  }
}

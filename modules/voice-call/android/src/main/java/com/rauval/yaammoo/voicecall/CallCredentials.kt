package com.rauval.yaammoo.voicecall

import org.json.JSONObject

/**
 * Ce que le serveur donne a ce telephone pour UN appel : reponse de `POST /call`, message
 * Firebase, ou `GET /call/incoming`. Trois chemins, une seule forme (que des chaines).
 * Voir architecture/calls.md.
 */
internal data class CallCredentials(
  val callId: String,
  /** Compte destinataire : l'appel est ignore si un autre compte est connecte. */
  val userId: String,
  val orderId: String,
  val orderLabel: String,
  val isCaller: Boolean,
  val peerName: String,
  val peerIsDriver: Boolean,
  val appId: String,
  val channel: String,
  val token: String,
  val uid: Int,
  /** Cle de cet appel, a renvoyer au serveur. Jamais enregistree, jamais journalisee. */
  val secret: String,
  val ringSeconds: Int,
  val maxSeconds: Int,
  /** Un seul telephone sonne : il rejoint la conversation sans attendre l'accord du serveur. */
  val exclusive: Boolean,
  /** Appelant seulement : numero de l'autre pour l'appel par telephone, vide si inconnu. */
  val peerPhone: String,
  /** Appelant seulement : attente du signal avant de proposer l'appel par telephone, 0 = jamais. */
  val phoneFallbackSeconds: Int,
) {
  companion object {
    /** @return null si un champ indispensable manque : l'appel est alors ignore. */
    fun from(data: Map<String, String>): CallCredentials? {
      fun text(key: String) = data[key].orEmpty().trim()
      fun number(key: String) = text(key).toIntOrNull()
      if (text("type") != "call" || text("provider") != "agora") return null
      val required = listOf("callId", "userId", "orderId", "appId", "channel", "token", "secret")
      if (required.any { text(it).isEmpty() }) return null
      return CallCredentials(
        callId = text("callId"),
        userId = text("userId"),
        orderId = text("orderId"),
        orderLabel = text("orderLabel"),
        isCaller = text("side") == "caller",
        peerName = text("peerName"),
        peerIsDriver = text("peerRole") == "driver",
        appId = text("appId"),
        channel = text("channel"),
        token = text("token"),
        uid = number("uid") ?: return null,
        secret = text("secret"),
        ringSeconds = number("ringSeconds") ?: return null,
        maxSeconds = number("maxSeconds") ?: return null,
        exclusive = text("exclusive") == "1",
        peerPhone = text("peerPhone"),
        phoneFallbackSeconds = number("phoneFallbackSeconds") ?: 0,
      )
    }
  }

  /** Ne jamais laisser le jeton ni la cle partir dans un journal. */
  override fun toString() = "CallCredentials($callId)"
}

/** Etat de l'appel vu par le serveur (reponse de `/sync`, `/accept`, `/end`, ou socket). */
internal data class ServerCallState(
  val callId: String,
  val status: String,
  val endReason: String?,
  val remoteRinging: Boolean,
  val answeredDeviceId: String?,
) {
  companion object {
    fun from(json: JSONObject): ServerCallState? {
      fun text(key: String) = if (json.isNull(key)) null else json.optString(key).takeIf { it.isNotEmpty() }
      return ServerCallState(
        callId = text("callId") ?: return null,
        status = text("status") ?: return null,
        endReason = text("endReason"),
        remoteRinging = json.optBoolean("remoteRinging", false),
        answeredDeviceId = text("answeredDeviceId"),
      )
    }
  }
}

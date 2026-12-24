package com.rauval.yaammoo.voicecall

import android.util.Log
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext
import org.json.JSONObject

/**
 * Reponse du serveur. [reached] faux = pas de reponse (reseau) : la demande peut etre
 * rejouee telle quelle, toutes les routes d'un appel le supportent.
 */
internal class CallReply(val httpCode: Int, val code: String?, val state: ServerCallState?) {
  val reached: Boolean get() = httpCode in 200..499
  val accepted: Boolean get() = httpCode in 200..299
}

/**
 * Dialogue du telephone avec le serveur pendant UN appel (`/call/:callId/...`). Fait par le
 * natif et non par l'app : le JavaScript ne tourne pas quand un appel reveille le telephone.
 * L'autorisation est la cle de l'appel, jamais la connexion du compte.
 */
internal class CallApi(private val config: CallConfig, private val credentials: CallCredentials) {

  /** Signe de vie : « ce telephone sonne / est en ligne », et retour de l'etat de l'appel. */
  suspend fun sync(phase: String): CallReply = post("sync", JSONObject().put("phase", phase))

  suspend fun accept(): CallReply = post("accept", JSONObject())

  /** Fin de l'appel : rejouee tant que le reseau manque, pour que l'autre ne sonne pas dans le vide. */
  suspend fun end(reason: String) {
    var wait = FIRST_RETRY_MS
    repeat(END_ATTEMPTS) {
      if (post("end", JSONObject().put("reason", reason)).reached) return
      delay(wait)
      wait *= 2
    }
  }

  private suspend fun post(route: String, body: JSONObject): CallReply = withContext(Dispatchers.IO) {
    var connection: HttpURLConnection? = null
    try {
      connection = (URL("${config.apiUrl}/call/${credentials.callId}/$route").openConnection() as HttpURLConnection).apply {
        requestMethod = "POST"
        connectTimeout = TIMEOUT_MS
        readTimeout = TIMEOUT_MS
        doOutput = true
        setRequestProperty("content-type", "application/json; charset=utf-8")
        setRequestProperty("accept", "application/json")
        setRequestProperty("x-call-secret", credentials.secret)
        setRequestProperty("x-app-version", config.appVersion)
        setRequestProperty("x-platform", "android")
      }
      body.put("deviceId", config.deviceId)
      connection.outputStream.use { it.write(body.toString().toByteArray(Charsets.UTF_8)) }
      val code = connection.responseCode
      val stream = if (code in 200..299) connection.inputStream else connection.errorStream
      val text = stream?.bufferedReader(Charsets.UTF_8)?.use { it.readText() }.orEmpty()
      val json = runCatching { JSONObject(text) }.getOrDefault(JSONObject())
      if (code !in 200..299) Log.w(TAG, "$route refuse ($code ${json.optString("code")})")
      CallReply(code, json.optString("code").ifEmpty { null }, json.optJSONObject("data")?.let { ServerCallState.from(it) })
    } catch (error: IOException) {
      Log.w(TAG, "$route sans reponse : ${error.javaClass.simpleName}")
      NO_ANSWER
    } catch (error: RuntimeException) {
      // Adresse du serveur absente ou invalide : l'appel suit son cours sans signalisation.
      Log.w(TAG, "$route impossible", error)
      NO_ANSWER
    } finally {
      connection?.disconnect()
    }
  }

  private companion object {
    const val TAG = "VoiceCall"
    const val TIMEOUT_MS = 8_000
    const val END_ATTEMPTS = 5
    const val FIRST_RETRY_MS = 1_000L
    val NO_ANSWER = CallReply(0, null, null)
  }
}

package com.rauval.yaammoo.voicecall

import android.content.Context
import android.content.SharedPreferences
import android.graphics.Color
import org.json.JSONObject

/**
 * Ce que l'app donne au module (`configure`), ENREGISTRE : un appel peut reveiller le
 * telephone alors que l'app est fermee, donc sans JavaScript pour le redonner.
 * Aucun secret ici : ni jeton de connexion, ni cle d'appel.
 */
internal class CallConfig(context: Context) {
  private val store: SharedPreferences = context.getSharedPreferences(STORE, Context.MODE_PRIVATE)
  private val labels by lazy { json(LABELS) }
  private val theme by lazy { json(THEME) }

  val apiUrl: String get() = store.getString(API_URL, null).orEmpty()
  val appVersion: String get() = store.getString(APP_VERSION, null).orEmpty()
  val deviceId: String get() = store.getString(DEVICE_ID, null).orEmpty()

  /** Compte connecte, vide apres une deconnexion. */
  val userId: String get() = store.getString(USER_ID, null).orEmpty()

  fun label(label: CallLabel): String = labels.optString(label.key).ifEmpty { label.french }

  /** Nom affiche : celui de la personne, sinon son role. */
  fun peerName(credentials: CallCredentials): String =
    credentials.peerName.ifEmpty { roleLabel(credentials) }

  fun roleLabel(credentials: CallCredentials): String =
    label(if (credentials.peerIsDriver) CallLabel.DRIVER else CallLabel.CLIENT)

  /** Couleurs du design system de l'app (`src/theme/ds.ts`) ; tons neutres si absentes. */
  fun color(color: CallColor): Int = theme.optInt(color.key, color.neutral)

  private fun json(key: String): JSONObject =
    runCatching { JSONObject(store.getString(key, null) ?: "{}") }.getOrDefault(JSONObject())

  companion object {
    private const val STORE = "yaammoo_voice_call"
    private const val API_URL = "apiUrl"
    private const val APP_VERSION = "appVersion"
    private const val USER_ID = "userId"
    private const val DEVICE_ID = "deviceId"
    private const val LABELS = "labels"
    private const val THEME = "theme"

    fun save(context: Context, values: CallConfigRecord) {
      context.getSharedPreferences(STORE, Context.MODE_PRIVATE).edit()
        .putString(API_URL, values.apiUrl.trimEnd('/'))
        .putString(APP_VERSION, values.appVersion)
        .putString(USER_ID, values.userId.orEmpty())
        .putString(DEVICE_ID, values.deviceId)
        .putString(LABELS, JSONObject(values.labels as Map<*, *>).toString())
        .putString(THEME, JSONObject(values.theme as Map<*, *>).toString())
        .apply()
    }
  }
}

/** Couleurs utilisees par l'ecran d'appel, avec un ton neutre si l'app ne les a pas donnees. */
internal enum class CallColor(val key: String, val neutral: Int) {
  BACKGROUND("background", Color.BLACK),
  TEXT("text", Color.WHITE),
  MUTED("muted", Color.LTGRAY),
  FILL("fill", Color.DKGRAY),
  ACCENT("accent", Color.DKGRAY),
  ONLINE("online", Color.GREEN),
  WARNING("warning", Color.YELLOW),
  ANSWER("answer", Color.GREEN),
  DANGER("danger", Color.RED),
}

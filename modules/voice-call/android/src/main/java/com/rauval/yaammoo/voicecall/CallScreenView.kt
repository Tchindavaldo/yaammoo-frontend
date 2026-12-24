package com.rauval.yaammoo.voicecall

import android.content.Context
import android.graphics.Color
import android.os.SystemClock
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.widget.Chronometer
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat

/**
 * L'ecran d'appel, dessine sans JavaScript : il doit s'ouvrir app fermee, telephone verrouille.
 * De haut en bas : reduire, la personne et l'etat, le repli par telephone, les boutons.
 */
internal class CallScreenView(
  context: Context,
  private val config: CallConfig,
  private val actions: Actions,
) : LinearLayout(context) {

  interface Actions {
    fun onAnswer()

    /** Refuser, annuler ou raccrocher. */
    fun onEnd()
    fun onMute()
    fun onRoute()
    fun onPhone()
    fun onMinimize()
    fun onClose()
  }

  private val words = CallText(config)
  private val ink = config.color(CallColor.TEXT)
  private val muted = config.color(CallColor.MUTED)
  private val fill = config.color(CallColor.FILL)

  private val minimize = ImageView(context)
  private val avatar = CallAvatar(context, config)
  private val name = callText(context, 28f, ink, bold = true, lines = 2)
  private val subtitle = callText(context, 15f, muted, lines = 2)
  private val status = callText(context, 17f, ink, lines = 2)
  private val timer = Chronometer(context)
  private val badge = CallBadge(context, config)

  private val phone = LinearLayout(context)
  private val phoneHint = callText(context, 14f, muted, lines = 2)

  private val incoming = LinearLayout(context)
  private val talking = LinearLayout(context)
  private val microphone = CallButton(context, config, SMALL)
  private val output = CallButton(context, config, SMALL)
  private val hangUp = CallButton(context, config, LARGE)
  private val close = CallButton(context, config, SMALL)

  init {
    orientation = VERTICAL
    setBackgroundColor(config.color(CallColor.BACKGROUND))
    addView(topBar(), LayoutParams(MATCH_PARENT, WRAP_CONTENT))
    // Defile si l'ecran est tres petit ou les textes tres grands ; les boutons restent visibles.
    val scroll = ScrollView(context).apply {
      isFillViewport = true
      isVerticalScrollBarEnabled = false
      addView(person(), MATCH_PARENT, WRAP_CONTENT)
    }
    addView(scroll, LayoutParams(MATCH_PARENT, 0, 1f))
    addView(controls(), LayoutParams(MATCH_PARENT, WRAP_CONTENT))
    ViewCompat.setOnApplyWindowInsetsListener(this) { view, insets ->
      val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
      view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
      insets
    }
  }

  fun render(snapshot: CallSnapshot) {
    val credentials = snapshot.credentials ?: return
    val phase = snapshot.phase
    minimize.visibility = if (snapshot.isActive && phase != CallPhase.INCOMING) View.VISIBLE else View.INVISIBLE

    val ringing = phase == CallPhase.INCOMING || (phase == CallPhase.OUTGOING && snapshot.remoteRinging)
    avatar.set(credentials.peerName, ringing)
    name.update(config.peerName(credentials))
    val details = words.subtitle(credentials)
    subtitle.update(details)
    subtitle.show(details.isNotEmpty())

    renderStatus(snapshot)
    renderBadge(snapshot)
    phone.show(snapshot.phoneFallback != null)
    phoneHint.show(snapshot.isActive)

    incoming.show(phase == CallPhase.INCOMING)
    talking.show(snapshot.isActive && phase != CallPhase.INCOMING)
    close.show(phase == CallPhase.ENDED && snapshot.phoneFallback != null)
    renderMicrophone(snapshot)
    renderOutput(snapshot)
  }

  private fun renderStatus(snapshot: CallSnapshot) {
    val connected = snapshot.phase == CallPhase.CONNECTED
    status.show(!connected)
    timer.show(connected)
    if (connected) {
      timer.base = SystemClock.elapsedRealtime() - (System.currentTimeMillis() - snapshot.connectedAt)
      timer.start()
      return
    }
    timer.stop()
    status.update(words.status(snapshot))
    status.setTextColor(if (snapshot.unreachable) config.color(CallColor.WARNING) else ink)
  }

  /** Vert : l'autre telephone est joint, sa connexion est active. */
  private fun renderBadge(snapshot: CallSnapshot) {
    val reached = snapshot.phase == CallPhase.CONNECTED || (snapshot.credentials?.isCaller == true && snapshot.remoteRinging)
    when {
      !snapshot.isActive || snapshot.phase == CallPhase.INCOMING -> badge.set(null, CallColor.ONLINE)
      snapshot.link == CallLink.RECONNECTING -> badge.set(CallLabel.RECONNECTING, CallColor.WARNING)
      !reached -> badge.set(null, CallColor.ONLINE)
      snapshot.link == CallLink.WEAK -> badge.set(CallLabel.WEAK, CallColor.WARNING)
      else -> badge.set(CallLabel.ONLINE, CallColor.ONLINE)
    }
  }

  private fun renderMicrophone(snapshot: CallSnapshot) {
    val icon = if (snapshot.muted) R.drawable.voice_call_ic_mic_off else R.drawable.voice_call_ic_mic
    val label = if (snapshot.muted) CallLabel.MICROPHONE_OFF else CallLabel.MICROPHONE
    microphone.toggle(icon, config.label(label), on = snapshot.muted)
  }

  private fun renderOutput(snapshot: CallSnapshot) {
    // Oreille et haut-parleur seulement : un simple interrupteur. Avec un casque, le nom de la sortie.
    val simple = snapshot.routes.all { it == CallRoute.EARPIECE || it == CallRoute.SPEAKER }
    val (icon, label) = when (snapshot.route) {
      CallRoute.BLUETOOTH -> R.drawable.voice_call_ic_bluetooth to
        snapshot.bluetoothName.ifEmpty { config.label(CallLabel.BLUETOOTH) }
      CallRoute.HEADSET -> R.drawable.voice_call_ic_headset to config.label(CallLabel.HEADSET)
      CallRoute.SPEAKER -> R.drawable.voice_call_ic_speaker to config.label(CallLabel.SPEAKER)
      CallRoute.EARPIECE -> R.drawable.voice_call_ic_speaker to
        config.label(if (simple) CallLabel.SPEAKER else CallLabel.EARPIECE)
    }
    output.toggle(icon, label, on = snapshot.route != CallRoute.EARPIECE)
    output.isEnabled = snapshot.routes.size > 1
    output.alpha = if (output.isEnabled) 1f else 0.4f
  }

  /** Active : disque clair, icone sombre, comme l'app Telephone. */
  private fun CallButton.toggle(icon: Int, label: String, on: Boolean) {
    set(icon, label, if (on) ink else fill, if (on) config.color(CallColor.BACKGROUND) else ink)
    isSelected = on
  }

  // --- Construction ---

  private fun topBar(): View {
    minimize.setImageResource(R.drawable.voice_call_ic_minimize)
    minimize.setColorFilter(ink)
    minimize.contentDescription = config.label(CallLabel.MINIMIZE)
    minimize.background = touchable(disc(fill), disc(Color.WHITE), ink)
    val padding = context.dp(10)
    minimize.setPadding(padding, padding, padding, padding)
    minimize.setOnClickListener { actions.onMinimize() }
    return LinearLayout(context).apply {
      setPadding(context.dp(16), context.dp(12), context.dp(16), 0)
      addView(minimize, LayoutParams(context.dp(44), context.dp(44)))
    }
  }

  private fun person(): View = LinearLayout(context).apply {
    orientation = VERTICAL
    gravity = Gravity.CENTER
    setPadding(context.dp(24), context.dp(8), context.dp(24), context.dp(8))
    addView(avatar, LayoutParams(context.dp(176), context.dp(176)))
    addView(name, LayoutParams(WRAP_CONTENT, WRAP_CONTENT).apply { topMargin = context.dp(4) })
    addView(subtitle, LayoutParams(WRAP_CONTENT, WRAP_CONTENT).apply { topMargin = context.dp(4) })
    status.accessibilityLiveRegion = View.ACCESSIBILITY_LIVE_REGION_POLITE
    addView(status, LayoutParams(WRAP_CONTENT, WRAP_CONTENT).apply { topMargin = context.dp(16) })
    timer.setTextSize(TypedValue.COMPLEX_UNIT_SP, 17f)
    timer.setTextColor(ink)
    // Chiffres de meme largeur : la duree ne tremble pas a chaque seconde.
    timer.fontFeatureSettings = "tnum"
    addView(timer, LayoutParams(WRAP_CONTENT, WRAP_CONTENT).apply { topMargin = context.dp(16) })
    addView(badge, LayoutParams(WRAP_CONTENT, WRAP_CONTENT).apply { topMargin = context.dp(12) })
    addView(phoneCard(), LayoutParams(MATCH_PARENT, WRAP_CONTENT).apply { topMargin = context.dp(16) })
  }

  /** Personne n'a sonne au bout de l'autre fil : proposer un appel normal. */
  private fun phoneCard(): View = phone.apply {
    orientation = VERTICAL
    gravity = Gravity.CENTER_HORIZONTAL
    background = rounded(fill, context.dp(20))
    val padding = context.dp(16)
    setPadding(padding, padding, padding, padding)
    phoneHint.text = config.label(CallLabel.STILL_TRYING)
    addView(phoneHint, LayoutParams(WRAP_CONTENT, WRAP_CONTENT).apply { bottomMargin = context.dp(12) })
    val accent = config.color(CallColor.ACCENT)
    val button = callText(context, 16f, ink, bold = true, lines = 2).apply {
      text = config.label(CallLabel.CALL_BY_PHONE)
      minHeight = context.dp(50)
      setPadding(context.dp(20), context.dp(12), context.dp(20), context.dp(12))
      background = touchable(rounded(accent, context.dp(25)), rounded(Color.WHITE, context.dp(25)), ink)
      setOnClickListener { actions.onPhone() }
    }
    addView(button, LayoutParams(MATCH_PARENT, WRAP_CONTENT))
    val cost = callText(context, 13f, muted, lines = 2)
    cost.text = config.label(CallLabel.PHONE_COST)
    addView(cost, LayoutParams(WRAP_CONTENT, WRAP_CONTENT).apply { topMargin = context.dp(10) })
  }

  private fun controls(): View {
    val white = ink
    val danger = config.color(CallColor.DANGER)
    val decline = CallButton(context, config, LARGE).apply {
      set(R.drawable.voice_call_ic_hang_up, config.label(CallLabel.DECLINE), danger, white)
      setOnClickListener { actions.onEnd() }
    }
    val answer = CallButton(context, config, LARGE).apply {
      set(R.drawable.voice_call_ic_call, config.label(CallLabel.ANSWER), config.color(CallColor.ANSWER), white)
      setOnClickListener { actions.onAnswer() }
    }
    incoming.row(decline, answer)
    hangUp.set(R.drawable.voice_call_ic_hang_up, config.label(CallLabel.HANG_UP), danger, white)
    hangUp.setOnClickListener { actions.onEnd() }
    microphone.setOnClickListener { actions.onMute() }
    output.setOnClickListener { actions.onRoute() }
    talking.row(microphone, hangUp, output)
    close.set(R.drawable.voice_call_ic_close, config.label(CallLabel.CLOSE), fill, ink)
    close.setOnClickListener { actions.onClose() }
    return LinearLayout(context).apply {
      orientation = VERTICAL
      gravity = Gravity.CENTER
      // Hauteur fixe : passer de la sonnerie a la conversation ne deplace rien.
      minimumHeight = context.dp(148)
      setPadding(context.dp(16), context.dp(12), context.dp(16), context.dp(24))
      addView(incoming, LayoutParams(MATCH_PARENT, WRAP_CONTENT))
      addView(talking, LayoutParams(MATCH_PARENT, WRAP_CONTENT))
      addView(close, LayoutParams(WRAP_CONTENT, WRAP_CONTENT))
    }
  }

  /** Boutons repartis sur la largeur, alignes par le haut de leur nom. */
  private fun LinearLayout.row(vararg buttons: View) {
    orientation = HORIZONTAL
    gravity = Gravity.CENTER
    buttons.forEach { addView(it, LayoutParams(0, WRAP_CONTENT, 1f)) }
  }

  /** Reecrire le meme texte le ferait relire par le lecteur d'ecran. */
  private fun TextView.update(value: String) {
    if (text.toString() != value) text = value
  }

  private companion object {
    const val SMALL = 60
    const val LARGE = 72
  }
}

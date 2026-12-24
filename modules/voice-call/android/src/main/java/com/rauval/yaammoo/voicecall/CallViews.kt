package com.rauval.yaammoo.voicecall

import android.animation.ValueAnimator
import android.content.Context
import android.content.res.ColorStateList
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Typeface
import android.graphics.drawable.Drawable
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.RippleDrawable
import android.text.TextUtils
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.view.animation.LinearInterpolator
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import androidx.core.content.ContextCompat
import kotlin.math.min
import kotlin.math.roundToInt

/** Les petites pieces de l'ecran d'appel : textes, boutons ronds, pastille, avatar. */

internal fun Context.dp(value: Int): Int = (value * resources.displayMetrics.density).roundToInt()

internal fun View.show(visible: Boolean) {
  visibility = if (visible) View.VISIBLE else View.GONE
}

internal fun withAlpha(color: Int, alpha: Float): Int =
  Color.argb((alpha * 255).roundToInt(), Color.red(color), Color.green(color), Color.blue(color))

internal fun disc(color: Int): Drawable = GradientDrawable().apply {
  shape = GradientDrawable.OVAL
  setColor(color)
}

internal fun rounded(color: Int, radius: Int): Drawable = GradientDrawable().apply {
  setColor(color)
  cornerRadius = radius.toFloat()
}

/** @param ink couleur du texte ou de l'icone, reprise tres claire pour l'effet au toucher. */
internal fun touchable(shape: Drawable, mask: Drawable, ink: Int): Drawable =
  RippleDrawable(ColorStateList.valueOf(withAlpha(ink, 0.25f)), shape, mask)

internal fun callText(context: Context, size: Float, color: Int, bold: Boolean = false, lines: Int = 1) =
  TextView(context).apply {
    setTextSize(TypedValue.COMPLEX_UNIT_SP, size)
    setTextColor(color)
    gravity = Gravity.CENTER
    maxLines = lines
    ellipsize = TextUtils.TruncateAt.END
    if (bold) typeface = Typeface.DEFAULT_BOLD
  }

/** Bouton rond, son nom dessous. Toute la colonne se touche et se lit comme un seul bouton. */
internal class CallButton(context: Context, config: CallConfig, diameter: Int) : LinearLayout(context) {
  private val circle = ImageView(context)
  private val caption = callText(context, 13f, config.color(CallColor.MUTED))
  private var look: List<Any>? = null

  init {
    orientation = VERTICAL
    gravity = Gravity.CENTER_HORIZONTAL
    isClickable = true
    isFocusable = true
    val padding = context.dp((diameter - ICON) / 2)
    circle.setPadding(padding, padding, padding, padding)
    circle.isDuplicateParentStateEnabled = true
    addView(circle, LayoutParams(context.dp(diameter), context.dp(diameter)))
    addView(caption, LayoutParams(WRAP_CONTENT, WRAP_CONTENT).apply { topMargin = context.dp(8) })
  }

  fun set(icon: Int, label: String, background: Int, ink: Int) {
    val next = listOf(icon, label, background, ink)
    // Refaire le fond a chaque detail de l'appel couperait l'effet au toucher.
    if (next == look) return
    look = next
    circle.setImageResource(icon)
    circle.imageTintList = ColorStateList.valueOf(ink)
    circle.background = touchable(disc(background), disc(Color.WHITE), ink)
    caption.text = label
    contentDescription = label
  }

  private companion object {
    const val ICON = 28
  }
}

/** Pastille « En ligne » (vert), « Connexion faible » ou « Reconnexion… » (orange). */
internal class CallBadge(context: Context, private val config: CallConfig) : LinearLayout(context) {
  private val dot = View(context)
  private val caption = callText(context, 14f, config.color(CallColor.TEXT), bold = true)

  init {
    orientation = HORIZONTAL
    gravity = Gravity.CENTER_VERTICAL
    setPadding(context.dp(12), context.dp(6), context.dp(14), context.dp(6))
    val size = context.dp(9)
    addView(dot, LayoutParams(size, size).apply { marginEnd = context.dp(8) })
    addView(caption, LayoutParams(WRAP_CONTENT, WRAP_CONTENT))
    visibility = INVISIBLE
  }

  /** Invisible plutot qu'absente : rien ne bouge a l'ecran quand elle apparait. */
  fun set(label: CallLabel?, color: CallColor) {
    visibility = if (label == null) INVISIBLE else VISIBLE
    if (label == null) return
    val value = config.color(color)
    dot.background = disc(value)
    caption.text = config.label(label)
    caption.setTextColor(value)
    background = rounded(withAlpha(value, 0.16f), context.dp(20))
  }
}

/** Initiales de la personne, ou une silhouette. Des ondes en partent tant que ca sonne. */
internal class CallAvatar(context: Context, config: CallConfig) : View(context) {
  private val fill = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = config.color(CallColor.FILL) }
  private val wave = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = config.color(CallColor.TEXT) }
  private val letters = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    color = config.color(CallColor.TEXT)
    textAlign = Paint.Align.CENTER
    typeface = Typeface.DEFAULT_BOLD
  }
  private val person = ContextCompat.getDrawable(context, R.drawable.voice_call_ic_person)?.mutate()?.apply {
    setTint(config.color(CallColor.TEXT))
  }
  private val animator = ValueAnimator.ofFloat(0f, 1f).apply {
    duration = WAVE_MS
    repeatCount = ValueAnimator.INFINITE
    interpolator = LinearInterpolator()
    addUpdateListener { invalidate() }
  }
  private var initials = ""
  private var ringing = false

  init {
    importantForAccessibility = IMPORTANT_FOR_ACCESSIBILITY_NO
  }

  fun set(name: String, ringing: Boolean) {
    val next = initialsOf(name)
    if (next != initials) {
      initials = next
      invalidate()
    }
    if (ringing != this.ringing) {
      this.ringing = ringing
      animateWaves()
    }
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    animateWaves()
  }

  override fun onDetachedFromWindow() {
    animator.cancel()
    super.onDetachedFromWindow()
  }

  private fun animateWaves() {
    if (ringing && isAttachedToWindow) animator.start() else animator.cancel()
    invalidate()
  }

  override fun onDraw(canvas: Canvas) {
    super.onDraw(canvas)
    val x = width / 2f
    val y = height / 2f
    val outer = min(x, y)
    val radius = outer * DISC_RATIO
    if (ringing) {
      repeat(WAVES) { index ->
        val progress = (animator.animatedFraction + index.toFloat() / WAVES) % 1f
        wave.alpha = ((1f - progress) * WAVE_ALPHA).roundToInt()
        canvas.drawCircle(x, y, radius + (outer - radius) * progress, wave)
      }
    }
    canvas.drawCircle(x, y, radius, fill)
    if (initials.isEmpty()) {
      val half = (radius * 0.5f).roundToInt()
      person?.setBounds(x.roundToInt() - half, y.roundToInt() - half, x.roundToInt() + half, y.roundToInt() + half)
      person?.draw(canvas)
    } else {
      letters.textSize = radius * 0.72f
      canvas.drawText(initials, x, y - (letters.ascent() + letters.descent()) / 2f, letters)
    }
  }

  private fun initialsOf(name: String): String = name.trim().split(Regex("\\s+"))
    .filter { it.isNotEmpty() && Character.isLetter(it.codePointAt(0)) }
    .take(2)
    .joinToString("") { String(Character.toChars(it.codePointAt(0))).uppercase() }

  private companion object {
    const val WAVE_MS = 2_400L
    const val WAVES = 2
    const val WAVE_ALPHA = 46

    /** Le disque dans la vue ; le reste est la place des ondes. */
    const val DISC_RATIO = 0.66f
  }
}

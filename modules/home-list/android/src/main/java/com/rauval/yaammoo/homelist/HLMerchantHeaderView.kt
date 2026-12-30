package com.rauval.yaammoo.homelist

import android.content.Context
import android.graphics.Color
import android.graphics.Outline
import android.graphics.drawable.GradientDrawable
import android.view.View
import android.view.ViewOutlineProvider

/**
 En-tete d'une rangee boutique (`MerchantHeader.tsx`, `HLMerchantHeaderView.swift`) :
 logo (`HLLayout.avatarSize`), nom + « Ouvert », puis a droite les chips commandes/avis au-dessus
 de 5 etoiles.

 Contenu reel et squelette superposes ; la revelation ne joue que sur leurs
 opacites (pilotees par la rangee, dans la meme animation que les cartes).
 */
class HLMerchantHeaderView(context: Context) : HLBox(context) {
  val content = HLBox(context)
  val skeleton = HLBox(context)

  val avatar = HLImageView(context)
  private val avatarRing = View(context)
  private val nameLabel = HLLabel(context)
  private val statusDot = View(context)
  private val statusLabel = HLLabel(context)
  private val ordersChip = HLLabel(context)
  private val votesChip = HLLabel(context)
  private val starsLabel = HLLabel(context)
  // Design aere : « ★ 4.5/5 » + pastille grise « N avis ».
  private val aereScore = HLLabel(context)
  private val aereReviews = HLLabel(context).apply {
    background = roundedBackground(HLAereColor.surface, 8f)
    insets = floatArrayOf(6f, 2f, 6f, 2f)
  }
  // Sous la note : « Livraison 13h » / « Livraison express » ; vide = rien.
  private val aereDelivery = HLLabel(context)

  private val avatarSkeleton = HLSkeletonView(context, AVATAR / 2)
  private val nameSkeleton = HLSkeletonView(context, 6f)
  private val ratingSkeleton = HLSkeletonView(context, 6f)

  init {
    setBackgroundColor(Color.WHITE)
    addAll(content, skeleton)

    avatar.outlineProvider = object : ViewOutlineProvider() {
      override fun getOutline(view: View, outline: Outline) = outline.setOval(0, 0, view.width, view.height)
    }
    avatar.clipToOutline = true
    // Anneau par-dessus l'avatar (bordure 1, #F2F2F7), comme le `border` iOS.
    avatarRing.background = GradientDrawable().apply {
      shape = GradientDrawable.OVAL
      setStroke(maxOf(1, 1.px()), HLColor.gray100)
    }

    nameLabel.setFont(700, 14f, HLColor.dark)
    statusDot.background = roundedBackground(HLColor.green, 3f)
    statusLabel.setFont(800, 10f, HLColor.green)
    statusLabel.text = "Ouvert"
    for (chip in listOf(ordersChip, votesChip)) {
      chip.background = roundedBackground(HLColor.chip, 8f)
      chip.insets = floatArrayOf(5f, 2f, 5f, 2f)
    }
    content.addAll(avatar, avatarRing, nameLabel, statusDot, statusLabel, ordersChip, votesChip, starsLabel)
    content.addAll(aereScore, aereReviews, aereDelivery)
    skeleton.addAll(avatarSkeleton, nameSkeleton, ratingSkeleton)

    onPlace = { w, h ->
      content.frame(0f, 0f, w, h)
      skeleton.frame(0f, 0f, w, h)
    }
    content.onPlace = { w, h -> placeContent(w, h) }
    skeleton.onPlace = { w, h ->
      val cy = h / 2f
      // Memes emplacements : avatar, nom 110x14, note 82x14.
      avatarSkeleton.frame(0f, cy - AVATAR / 2, AVATAR, AVATAR)
      nameSkeleton.frame(TEXT_X, cy - 7f, 110f, 14f)
      ratingSkeleton.frame(w - 82f, cy - 7f, 82f, 14f)
    }
  }

  private fun placeContent(w: Float, h: Float) {
    val cy = h / 2f
    // Gauche : avatar + nom / statut (gap 8).
    avatar.frame(0f, cy - AVATAR / 2, AVATAR, AVATAR)
    avatarRing.frame(0f, cy - AVATAR / 2, AVATAR, AVATAR)
    val nameH = nameLabel.lineHeight()
    val statusH = 12f
    val blockTop = cy - (nameH + 1f + statusH) / 2f
    nameLabel.frame(TEXT_X, blockTop, minOf(120f, nameLabel.textWidth()), nameH)
    statusDot.frame(TEXT_X, blockTop + nameH + 1f + (statusH - 6f) / 2f, 6f, 6f)
    statusLabel.frame(TEXT_X + 10f, blockTop + nameH + 1f, statusLabel.textWidth(), statusH)

    // Droite : chips (paddingH 5, paddingV 2, gap 4) puis etoiles (gap 3).
    val chipH = 18f
    val starsH = 17f
    val rightTop = cy - (chipH + 3f + starsH) / 2f
    var x = w
    for (chip in listOf(votesChip, ordersChip)) {
      val cw = chip.fitWidth()
      x -= cw
      chip.frame(x, rightTop, cw, chipH)
      x -= 4f
    }
    val starsW = starsLabel.textWidth()
    starsLabel.frame(w - starsW, rightTop + chipH + 3f, starsW, starsH)

    // Design aere : ligne de note (pastille avis a droite, marginLeft 4), puis
    // la livraison dessous (gap 3, alignee a droite) ; le bloc reste centre.
    val deliveryH = if (aereDelivery.visibility == View.VISIBLE) 12f else 0f
    val noteTop = if (deliveryH > 0f) cy - (18f + 3f + deliveryH) / 2f else cy - 9f
    val rw = aereReviews.fitWidth()
    aereReviews.frame(w - rw, noteTop, rw, 18f)
    val sw = aereScore.textWidth()
    aereScore.frame(w - rw - 4f - sw, noteTop, sw, 18f)
    val dw = aereDelivery.textWidth()
    aereDelivery.frame(w - dw, noteTop + 18f + 3f, dw, deliveryH)
  }

  /** `null` = fantome : seul le squelette a un sens. */
  fun configure(shop: HLShop?) {
    if (shop == null) {
      nameLabel.text = null
      ordersChip.text = null
      votesChip.text = null
      starsLabel.text = null
      aereScore.text = null
      aereReviews.text = null
      aereReviews.visibility = View.INVISIBLE
      aereDelivery.text = null
      aereDelivery.visibility = View.INVISIBLE
      HLImage.clear(avatar)
      content.relayout()
      return
    }
    nameLabel.text = shop.name
    // Distance (`MerchantHeader.tsx` : « Ouvert · 1,2 km », distance en gris).
    statusLabel.text = statusText(shop.distance)
    val aere = HLDesign.aere
    for (v in listOf(ordersChip, votesChip, starsLabel)) v.visibility = if (aere) View.INVISIBLE else View.VISIBLE
    for (v in listOf(aereScore, aereReviews)) v.visibility = if (aere) View.VISIBLE else View.INVISIBLE
    val showDelivery = aere && shop.deliveryLabel.isNotEmpty()
    aereDelivery.visibility = if (showDelivery) View.VISIBLE else View.INVISIBLE
    if (aere) {
      aereScore.text = HLRuns()
        .icon("star", 13f, HLColor.starYellow).gap(3f)
        .run(shop.ratingText, 800, 13f, HLAereColor.ink)
        .build()
      aereReviews.text = HLRuns().run("${shop.votes} avis", 700, 10f, HLAereColor.text2).build()
      // Sans avis : la note vaut « Nouveau » (JS), la pastille « 0 avis » reste affichee.
      // `MerchantHeader.tsx` : « Livraison » gris, valeur en accent.
      aereDelivery.text = if (showDelivery) {
        // « 12h 13h 14h » : 1er créneau (le plus proche) en accent, suivants en gris.
        val slots = shop.deliveryLabel.split(" ").filter { it.isNotEmpty() }
        val runs = HLRuns()
          .run("Livraison ", 700, 10f, HLColor.muted)
          .run(slots.firstOrNull() ?: "", 800, 10f, HLColor.accent)
        if (slots.size > 1) runs.run(" " + slots.drop(1).joinToString(" "), 700, 10f, HLColor.muted)
        runs.build()
      } else {
        null
      }
      content.relayout()
      return
    }
    ordersChip.text = chipText("receipt-outline", "${shop.orders}")
    votesChip.text = chipText("people-outline", "${shop.votes}")
    // Les 5 etoiles sont pleines dans l'original (#e8440a), `gap: 2`.
    val stars = HLRuns()
    for (i in 0 until 5) {
      stars.icon("star", 14f, HLColor.accent)
      if (i < 4) stars.gap(2f)
    }
    starsLabel.text = stars.build()
    content.relayout()
  }

  private fun statusText(distance: String): CharSequence {
    val runs = HLRuns().run("Ouvert", 800, 10f, HLColor.green)
    if (distance.isNotEmpty()) runs.run(" · $distance", 700, 10f, HLColor.muted)
    return runs.build()
  }

  private fun chipText(icon: String, value: String): CharSequence =
    HLRuns().icon(icon, 11f, Color.BLACK).gap(3f).run(value, 700, 10f, HLColor.chipText).build()

  fun setSkeletonBreathing(on: Boolean) {
    avatarSkeleton.setBreathing(on)
    nameSkeleton.setBreathing(on)
    ratingSkeleton.setBreathing(on)
  }

  companion object {
    val AVATAR: Float get() = HLLayout.avatarSize
    /** Debut du nom / statut : avatar + gap 8. */
    private val TEXT_X: Float get() = AVATAR + 8f
  }
}

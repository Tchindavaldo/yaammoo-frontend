package com.rauval.yaammoo.voicecall

import android.Manifest
import android.app.Activity
import android.app.KeyguardManager
import android.content.Context
import android.content.Intent
import android.media.AudioManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.view.KeyEvent
import android.view.WindowManager
import androidx.core.view.WindowCompat

/**
 * Fenetre de l'ecran d'appel, au-dessus de l'app et du verrouillage. La fermer ne coupe pas
 * l'appel : la notification et l'app y ramenent.
 */
class CallActivity : Activity(), CallScreenView.Actions {
  private lateinit var screen: CallScreenView
  private val onSnapshot: (CallSnapshot) -> Unit = { render(it) }

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O_MR1) {
      // Ensuite, le manifeste s'en charge (showWhenLocked, turnScreenOn).
      @Suppress("DEPRECATION")
      window.addFlags(
        WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON,
      )
    }
    WindowCompat.setDecorFitsSystemWindows(window, false)
    WindowCompat.getInsetsController(window, window.decorView).apply {
      isAppearanceLightStatusBars = false
      isAppearanceLightNavigationBars = false
    }
    volumeControlStream = AudioManager.STREAM_VOICE_CALL
    screen = CallScreenView(this, CallConfig(this), this)
    setContentView(screen)
    CallManager.addListener(onSnapshot)
    render(CallManager.snapshot)
    handle(intent)
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    setIntent(intent)
    render(CallManager.snapshot)
    handle(intent)
  }

  override fun onStart() {
    super.onStart()
    CallManager.screenShown(this)
  }

  override fun onStop() {
    CallManager.screenHidden(this)
    // Quittee sur « injoignable » : la personne a vu le bouton et n'en a pas voulu.
    if (isFinishing) CallManager.close()
    super.onStop()
  }

  override fun onDestroy() {
    CallManager.removeListener(onSnapshot)
    super.onDestroy()
  }

  private fun render(snapshot: CallSnapshot) {
    if (snapshot.phase == CallPhase.IDLE) {
      if (!isFinishing) finishAndRemoveTask()
      return
    }
    screen.render(snapshot)
    // Pendant la sonnerie, l'ecran ne doit pas s'eteindre ; ensuite, reglage habituel du telephone.
    val waiting = snapshot.phase == CallPhase.INCOMING || snapshot.phase == CallPhase.OUTGOING ||
      snapshot.phase == CallPhase.CONNECTING
    if (waiting) {
      window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    } else {
      window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    }
  }

  private fun handle(intent: Intent) {
    if (intent.action != ACTION_ANSWER) return
    // Une seule fois : l'ecran peut etre recree avec la meme demande.
    intent.action = null
    if (intent.getStringExtra(EXTRA_CALL_ID) == CallManager.snapshot.credentials?.callId) onAnswer()
  }

  // --- Boutons ---

  override fun onAnswer() {
    if (CallManager.snapshot.phase != CallPhase.INCOMING) return
    if (CallManager.canUseMicrophone(this)) {
      CallManager.answer()
      return
    }
    CallManager.silenceRinger()
    val keyguard = getSystemService(Context.KEYGUARD_SERVICE) as KeyguardManager
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O || !keyguard.isKeyguardLocked) {
      askMicrophone()
      return
    }
    // La demande de micro ne s'affiche pas sur un telephone verrouille.
    keyguard.requestDismissKeyguard(
      this,
      object : KeyguardManager.KeyguardDismissCallback() {
        override fun onDismissSucceeded() = askMicrophone()
      },
    )
  }

  private fun askMicrophone() = requestPermissions(arrayOf(Manifest.permission.RECORD_AUDIO), REQUEST_MICROPHONE)

  override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<String>, grantResults: IntArray) {
    super.onRequestPermissionsResult(requestCode, permissions, grantResults)
    // Vide : demande interrompue, pas refusee. L'appel attend toujours une reponse.
    if (requestCode != REQUEST_MICROPHONE || grantResults.isEmpty()) return
    if (CallManager.canUseMicrophone(this)) CallManager.answer() else CallManager.microphoneRefused()
  }

  override fun onEnd() = CallManager.hangUp()

  override fun onMute() = CallManager.toggleMuted()

  override fun onRoute() = CallManager.nextRoute()

  /** L'app Telephone s'ouvre, numero deja compose : c'est la personne qui lance l'appel. */
  override fun onPhone() {
    val number = CallManager.snapshot.phoneFallback ?: return
    val dial = Intent(Intent.ACTION_DIAL, Uri.fromParts("tel", number, null))
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    // Sans app Telephone (tablette), l'appel par internet continue.
    runCatching { startActivity(dial) }.onSuccess { CallManager.dismiss() }
  }

  override fun onMinimize() = finish()

  override fun onClose() = CallManager.close()

  /** Les touches de volume font taire la sonnerie, comme pour un appel normal. */
  override fun onKeyDown(keyCode: Int, event: KeyEvent?): Boolean {
    val volume = keyCode == KeyEvent.KEYCODE_VOLUME_UP || keyCode == KeyEvent.KEYCODE_VOLUME_DOWN
    if (volume && CallManager.snapshot.phase == CallPhase.INCOMING) {
      CallManager.silenceRinger()
      return true
    }
    return super.onKeyDown(keyCode, event)
  }

  internal companion object {
    private const val ACTION_ANSWER = "com.rauval.yaammoo.voicecall.ANSWER"
    private const val EXTRA_CALL_ID = "callId"
    private const val REQUEST_MICROPHONE = 1

    fun intent(context: Context): Intent =
      Intent(context, CallActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)

    /** Bouton « Repondre » de la notification ou d'un casque. */
    fun answerIntent(context: Context, callId: String): Intent =
      intent(context).setAction(ACTION_ANSWER).putExtra(EXTRA_CALL_ID, callId)
  }
}

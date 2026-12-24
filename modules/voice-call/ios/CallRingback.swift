import AVFoundation
import UIKit

/** Fichiers du module (sons, image) : dans son propre paquet de ressources. */
enum CallResources {
  private static let bundle: Bundle = {
    let host = Bundle(for: CallRingback.self)
    let url = host.url(forResource: "VoiceCallResources", withExtension: "bundle")
    return url.flatMap(Bundle.init(url:)) ?? host
  }()

  static var ringback: URL? {
    bundle.url(forResource: "voice_call_ringback", withExtension: "wav")
  }

  /** Logo sur le bouton de l'ecran d'appel du systeme. */
  static var icon: Data? {
    bundle.url(forResource: "voice_call_icon", withExtension: "png").flatMap { try? Data(contentsOf: $0) }
  }
}

/**
 Tonalite entendue par l'emetteur, seulement quand l'autre telephone sonne vraiment.
 Le son est fabrique par `sounds/ringback.py`.
 */
final class CallRingback {
  private var player: AVAudioPlayer?

  func play(_ on: Bool) {
    guard on else {
      player?.stop()
      player = nil
      return
    }
    guard player == nil, let url = CallResources.ringback else { return }
    player = try? AVAudioPlayer(contentsOf: url)
    player?.numberOfLoops = -1
    player?.play()
  }
}

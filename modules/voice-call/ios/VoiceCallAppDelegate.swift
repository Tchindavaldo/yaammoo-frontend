import ExpoModulesCore
import UIKit

/** Prepare les appels au lancement de l'app, meme reveillee par un appel et sans JavaScript. */
public class VoiceCallAppDelegate: ExpoAppDelegateSubscriber {
  public func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    CallManager.shared.start()
    return true
  }
}

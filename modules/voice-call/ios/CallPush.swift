import Foundation
import PushKit

/** Push VoIP : iOS reveille l'app, meme fermee, pour faire sonner l'appel. */
final class CallPush: NSObject, PKPushRegistryDelegate {
  var onToken: ((String) -> Void)?
  /** ⚠️ Chaque push DOIT etre declaree a CallKit avant `done`, sinon iOS n'en livre plus. */
  var onPush: ((_ payload: [AnyHashable: Any], _ done: @escaping () -> Void) -> Void)?

  /** Jeton de ce telephone ; `nil` tant qu'iOS ne l'a pas donne. */
  private(set) var token: String?
  private var registry: PKPushRegistry?

  func start() {
    guard registry == nil else { return }
    let registry = PKPushRegistry(queue: .main)
    registry.delegate = self
    registry.desiredPushTypes = [.voIP]
    self.registry = registry
  }

  func pushRegistry(
    _ registry: PKPushRegistry, didUpdate credentials: PKPushCredentials, for type: PKPushType
  ) {
    guard type == .voIP else { return }
    let token = credentials.token.map { String(format: "%02x", $0) }.joined()
    self.token = token
    onToken?(token)
  }

  func pushRegistry(_ registry: PKPushRegistry, didInvalidatePushTokenFor type: PKPushType) {
    if type == .voIP { token = nil }
  }

  func pushRegistry(
    _ registry: PKPushRegistry, didReceiveIncomingPushWith payload: PKPushPayload,
    for type: PKPushType, completion: @escaping () -> Void
  ) {
    guard type == .voIP, let onPush else { return completion() }
    onPush(payload.dictionaryPayload, completion)
  }
}

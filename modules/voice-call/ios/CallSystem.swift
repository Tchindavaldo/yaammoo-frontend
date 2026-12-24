import AVFoundation
import CallKit

/** Ce que la personne fait depuis l'ecran d'appel d'iOS (verrouille, ilot, voiture...). */
protocol CallSystemEvents: AnyObject {
  /** `action` est a confirmer une fois dans le canal : iOS ouvre alors le son. */
  func systemAnswered(_ uuid: UUID, _ action: CXAnswerCallAction)
  func systemHungUp(_ uuid: UUID)
  func systemMuted(_ uuid: UUID, _ muted: Bool)
  /** iOS donne ou reprend le son de l'appel. */
  func systemAudio(active: Bool)
  /** iOS a oublie tous les appels de l'app. */
  func systemReset()
}

/** CallKit : l'appel sonne et s'affiche comme un appel normal, meme telephone verrouille. */
final class CallSystem: NSObject, CXProviderDelegate {
  weak var events: CallSystemEvents?

  private let provider: CXProvider
  private let controller = CXCallController()
  private let observer = CXCallObserver()
  /** Appels declares a iOS et pas encore termines. */
  private var known: Set<UUID> = []

  override init() {
    let configuration = CXProviderConfiguration()
    configuration.supportsVideo = false
    configuration.maximumCallGroups = 1
    configuration.maximumCallsPerCallGroup = 1
    configuration.supportedHandleTypes = [.generic]
    // L'historique du telephone rappellerait par l'operateur, sans le numero.
    configuration.includesCallsInRecents = false
    configuration.iconTemplateImageData = CallResources.icon
    provider = CXProvider(configuration: configuration)
    super.init()
    provider.setDelegate(self, queue: .main)
  }

  /** Un appel, le notre ou celui de l'operateur, occupe le telephone. */
  var isBusy: Bool { observer.calls.contains { !$0.hasEnded } }

  // MARK: - Demandes de l'app

  /** Sonnerie. Refusee (`Error`) si la personne ne veut pas etre derangee. */
  func reportIncoming(_ uuid: UUID, name: String, _ done: @escaping (Error?) -> Void) {
    known.insert(uuid)
    provider.reportNewIncomingCall(with: uuid, update: update(name)) { error in
      DispatchQueue.main.async { done(error) }
    }
  }

  func startOutgoing(_ uuid: UUID, name: String, _ done: @escaping (Bool) -> Void) {
    known.insert(uuid)
    let start = CXStartCallAction(call: uuid, handle: CXHandle(type: .generic, value: name))
    request(start) { [weak self] accepted in
      if accepted, let self { self.provider.reportCall(with: uuid, updated: self.update(name)) }
      done(accepted)
    }
  }

  /** Notre bouton « Repondre » : meme chemin que celui d'iOS. */
  func requestAnswer(_ uuid: UUID, _ done: @escaping (Bool) -> Void) {
    request(CXAnswerCallAction(call: uuid), done)
  }

  /** L'autre a decroche : iOS affiche la duree. */
  func connected(_ uuid: UUID) {
    provider.reportOutgoingCall(with: uuid, connectedAt: Date())
  }

  func setMuted(_ uuid: UUID, _ muted: Bool, _ done: @escaping (Bool) -> Void) {
    request(CXSetMutedCallAction(call: uuid, muted: muted), done)
  }

  /** `reason` : ce qui a termine l'appel ; `nil` quand la personne raccroche ici. */
  func end(_ uuid: UUID, reason: CXCallEndedReason?) {
    guard known.remove(uuid) != nil else { return }
    if let reason { return provider.reportCall(with: uuid, endedAt: Date(), reason: reason) }
    request(CXEndCallAction(call: uuid)) { [provider] accepted in
      if !accepted { provider.reportCall(with: uuid, endedAt: Date(), reason: .failed) }
    }
  }

  private func request(_ action: CXCallAction, _ done: @escaping (Bool) -> Void) {
    controller.request(CXTransaction(action: action)) { error in
      DispatchQueue.main.async { done(error == nil) }
    }
  }

  private func update(_ name: String) -> CXCallUpdate {
    let update = CXCallUpdate()
    update.remoteHandle = CXHandle(type: .generic, value: name)
    update.localizedCallerName = name
    update.hasVideo = false
    update.supportsHolding = false
    update.supportsGrouping = false
    update.supportsUngrouping = false
    update.supportsDTMF = false
    return update
  }

  // MARK: - CXProviderDelegate

  func providerDidReset(_ provider: CXProvider) {
    known.removeAll()
    events?.systemReset()
  }

  func provider(_ provider: CXProvider, perform action: CXStartCallAction) {
    action.fulfill()
    provider.reportOutgoingCall(with: action.callUUID, startedConnectingAt: Date())
  }

  func provider(_ provider: CXProvider, perform action: CXAnswerCallAction) {
    guard let events else { return action.fail() }
    events.systemAnswered(action.callUUID, action)
  }

  func provider(_ provider: CXProvider, perform action: CXEndCallAction) {
    // Absent : c'est l'app qui vient de raccrocher, tout est deja arrete.
    if known.remove(action.callUUID) != nil { events?.systemHungUp(action.callUUID) }
    action.fulfill()
  }

  func provider(_ provider: CXProvider, perform action: CXSetMutedCallAction) {
    events?.systemMuted(action.callUUID, action.isMuted)
    action.fulfill()
  }

  func provider(_ provider: CXProvider, didActivate audioSession: AVAudioSession) {
    events?.systemAudio(active: true)
  }

  func provider(_ provider: CXProvider, didDeactivate audioSession: AVAudioSession) {
    events?.systemAudio(active: false)
  }
}

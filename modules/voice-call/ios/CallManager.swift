import CallKit
import Foundation

/** Ce qu'un module (un JavaScript charge) veut savoir. */
struct CallListener {
  let onState: (CallSnapshot) -> Void
  let onToken: (String) -> Void
}

/**
 Les appels de ce telephone : un seul a la fois. Vit autant que l'app, sans dependre du
 JavaScript : une push VoIP peut arriver avant lui. Tout se passe sur le fil principal,
 sauf `current`, lisible de partout.
 */
final class CallManager: CallSystemEvents {
  static let shared = CallManager()

  let system = CallSystem()
  let push = CallPush()
  private(set) var config = CallConfig()
  private(set) var snapshot = CallSnapshot()

  private var session: CallSession?
  /** Appels deja traites : une push livree deux fois ne sonne pas deux fois. */
  private var handled: [String] = []
  private let closing = CallTimer()

  private var listeners: [UUID: CallListener] = [:]
  private lazy var window = CallWindow(self)

  private let lock = NSLock()
  private var published = CallSnapshot()

  /** Au lancement de l'app, meme en arriere-plan pour une push. */
  func start() {
    system.events = self
    push.onPush = { [weak self] payload, done in
      guard let self else { return done() }
      self.receive(payload, done)
    }
    push.onToken = { [weak self] token in
      self?.listeners.values.forEach { $0.onToken(token) }
    }
    push.start()
  }

  /** Dernier etat, depuis n'importe quel fil. */
  var current: CallSnapshot {
    lock.lock()
    defer { lock.unlock() }
    return published
  }

  /** Un appel, ici ou avec l'operateur, occupe ce telephone. */
  var isBusy: Bool { current.isActive || system.isBusy }

  /** Un rechargement du JavaScript cree le nouveau module avant d'oublier l'ancien. */
  func listen(_ id: UUID, _ listener: CallListener) { listeners[id] = listener }

  func forget(_ id: UUID) { listeners[id] = nil }

  // MARK: - Demandes de l'app

  func configure(_ config: CallConfig) {
    self.config = config
    config.save()
    // Compte deconnecte : l'appel en cours n'est plus le sien.
    if config.userId.isEmpty { hangUp() }
    window.refresh()
  }

  func startOutgoing(_ call: CallCredentials) -> Bool {
    guard call.isCaller, !snapshot.isActive, CallMicrophone.isGranted else { return false }
    newSession(call).startOutgoing()
    window.show()
    return true
  }

  func updateState(_ state: ServerCallState) {
    session?.onServerState(state)
  }

  func showScreen() {
    if snapshot.phase != .idle { window.show() }
  }

  // MARK: - Gestes de l'ecran d'appel

  func answer() {
    guard let session, session.snapshot.phase == .incoming else { return }
    system.requestAnswer(session.call.uuid) { [weak session] accepted in
      if !accepted { session?.finish(CallEnd.failed) }
    }
  }

  func hangUp() { session?.hangUp() }

  func toggleMuted() { session?.toggleMuted() }

  func nextRoute() { session?.nextRoute() }

  /** Ferme l'ecran d'un appel termine. */
  func close() {
    guard !snapshot.isActive else { return }
    closing.cancel()
    session = nil
    publish(CallSnapshot())
  }

  /** L'appel laisse la place : la personne va appeler par l'operateur. */
  func dismiss() {
    hangUp()
    close()
  }

  // MARK: - Appel recu

  private func receive(_ payload: [AnyHashable: Any], _ done: @escaping () -> Void) {
    guard let call = CallCredentials(payload) else { return refuse(UUID(), "", done) }
    let name = CallText.caller(call, config)

    // iOS exige que chaque push soit declaree, meme celle d'un appel qui sonne deja.
    if snapshot.isActive, session?.call.callId == call.callId {
      return system.reportIncoming(call.uuid, name: name) { _ in done() }
    }
    guard !call.isCaller, call.userId == config.userId, !handled.contains(call.callId) else {
      return refuse(call.uuid, name, done)
    }
    if snapshot.isActive {
      remember(call)
      CallApi(call, config).end(CallEnd.busy) {}
      return refuse(call.uuid, name, done)
    }
    newSession(call).startIncoming(done)
  }

  /** Appel qui ne sonnera pas ici : declare a iOS, puis retire aussitot. */
  private func refuse(_ uuid: UUID, _ name: String, _ done: @escaping () -> Void) {
    system.reportIncoming(uuid, name: name) { [system] _ in
      system.end(uuid, reason: .failed)
      done()
    }
  }

  private func newSession(_ call: CallCredentials) -> CallSession {
    closing.cancel()
    remember(call)
    let session = CallSession(call, config, system)
    session.onChange = { [weak self, weak session] snapshot in
      // Un appel termine n'efface pas celui qui l'a remplace.
      guard let self, self.session === session else { return }
      self.publish(snapshot)
    }
    self.session = session
    return session
  }

  private func remember(_ call: CallCredentials) {
    handled = handled.suffix(19) + [call.callId]
  }

  private func publish(_ snapshot: CallSnapshot) {
    self.snapshot = snapshot
    lock.lock()
    published = snapshot
    lock.unlock()

    // Termine : l'ecran le dit un instant ; avec le repli par telephone, il attend le choix.
    if snapshot.phase == .ended, snapshot.phoneFallback == nil {
      closing.start(after: 1.8) { [weak self] in self?.close() }
    }
    window.refresh()
    listeners.values.forEach { $0.onState(snapshot) }
  }

  // MARK: - CallSystemEvents

  func systemAnswered(_ uuid: UUID, _ action: CXAnswerCallAction) {
    guard let session, session.call.uuid == uuid else { return action.fail() }
    session.answer(action)
  }

  func systemHungUp(_ uuid: UUID) {
    if session?.call.uuid == uuid { session?.hangUp() }
  }

  func systemMuted(_ uuid: UUID, _ muted: Bool) {
    if session?.call.uuid == uuid { session?.setMuted(muted) }
  }

  func systemAudio(active: Bool) { session?.soundChanged(open: active) }

  func systemReset() { session?.hangUp() }
}

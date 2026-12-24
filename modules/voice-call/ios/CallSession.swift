import CallKit
import UIKit

/**
 Un appel, de la sonnerie a la fin, sur le fil principal. Chacun son role : le serveur
 arbitre (un seul telephone repond), Agora dit si l'autre est vraiment la, CallKit tient le
 son et l'ecran du systeme.
 */
final class CallSession: CallEngineEvents {
  let call: CallCredentials
  private(set) var snapshot: CallSnapshot
  var onChange: ((CallSnapshot) -> Void)?

  private let config: CallConfig
  private let system: CallSystem
  private let api: CallApi
  private let audio = CallAudio()
  private let ringback = CallRingback()
  private lazy var engine = CallEngine(self.call, self)

  /** Duree permise : la sonnerie, puis la conversation. */
  private let limit = CallTimer()
  /** L'autre n'est pas, ou plus, dans l'appel. */
  private let absence = CallTimer()
  /** Notre propre reseau est coupe. */
  private let cut = CallTimer()
  /** Aucun signe du telephone de l'autre. */
  private let silence = CallTimer()
  /** iOS tarde a ouvrir le son. */
  private let sound = CallTimer()
  private let confirmation = CallTimer()
  private let retry = CallTimer()
  private let beat = CallTimer()

  /** Reponse gardee jusqu'a l'entree dans le canal : iOS affiche alors la duree. */
  private var answering: CXAnswerCallAction?
  /** Le micro est autorise et la session reglee pour parler. */
  private var ready = false
  /** iOS a ouvert le son. */
  private var audible = false
  private var background = UIBackgroundTaskIdentifier.invalid

  init(_ call: CallCredentials, _ config: CallConfig, _ system: CallSystem) {
    self.call = call
    self.config = config
    self.system = system
    api = CallApi(call, config)
    snapshot = CallSnapshot(credentials: call)
  }

  // MARK: - Debut

  func startOutgoing() {
    begin(.outgoing)
    sync()
    prepareAudio()
    system.startOutgoing(call.uuid, name: CallText.caller(call, config)) { [weak self] accepted in
      // Refuse par iOS : l'appel continue sur notre ecran, l'app ouvre le son elle-meme.
      self?.expectSound(after: accepted ? 2 : 0)
    }
    engine.join()
    limitRinging(call.phoneFallbackSeconds + call.ringSeconds)
    guard call.phoneFallbackSeconds > 0 else { return }
    silence.start(after: TimeInterval(call.phoneFallbackSeconds)) { [weak self] in
      self?.update { if $0.phase == .outgoing, !$0.remoteRinging { $0.unreachable = true } }
    }
  }

  /** `reported` : l'appel est declare a iOS, la push peut etre rendue. */
  func startIncoming(_ reported: @escaping () -> Void) {
    begin(.incoming)
    limitRinging(call.ringSeconds)
    system.reportIncoming(call.uuid, name: CallText.caller(call, config)) { [weak self] error in
      if let self {
        if error == nil {
          // L'appelant ne lit « Ca sonne » que si ce telephone sonne vraiment.
          self.sync()
        } else {
          // Ne pas deranger : ce telephone ne sonne pas, un autre du meme compte le peut encore.
          self.finish(CallEnd.noAnswer, notify: self.call.exclusive)
        }
      }
      reported()
    }
  }

  private func begin(_ phase: CallPhase) {
    background = UIApplication.shared.beginBackgroundTask(withName: "voice-call") { [weak self] in
      self?.endBackground()
    }
    audio.onOutput = { [weak self] output in
      self?.update {
        $0.route = output.route
        $0.routes = output.routes
        $0.bluetoothName = output.bluetoothName
      }
    }
    update { $0.phase = phase }
  }

  // MARK: - Gestes

  func answer(_ action: CXAnswerCallAction) {
    guard snapshot.phase == .incoming else { return action.fail() }
    answering = action
    limit.cancel()
    expectPeer(within: 20)
    // iOS abandonne une reponse trop longue (canal lent, question du micro).
    confirmation.start(after: 8) { [weak self] in self?.confirmAnswer() }
    update { $0.phase = .connecting }
    CallMicrophone.request { [weak self] granted in
      guard let self, self.snapshot.isActive else { return }
      guard granted else { return self.finish(CallEnd.microphone) }
      self.prepareAudio()
      if self.call.exclusive { self.engine.join() }
      self.accept()
    }
  }

  func hangUp() {
    switch snapshot.phase {
    case .incoming: finish(CallEnd.declined, local: true)
    case .outgoing: finish(CallEnd.cancelled, local: true)
    default: finish(CallEnd.hangup, local: true)
    }
  }

  func toggleMuted() {
    guard snapshot.isActive else { return }
    let muted = !snapshot.muted
    system.setMuted(call.uuid, muted) { [weak self] accepted in
      if !accepted { self?.setMuted(muted) }
    }
  }

  func setMuted(_ muted: Bool) {
    engine.setMuted(muted)
    update { $0.muted = muted }
  }

  func nextRoute() {
    let routes = snapshot.routes
    guard snapshot.isActive, routes.count > 1 else { return }
    let index = routes.firstIndex(of: snapshot.route).map { $0 + 1 } ?? 0
    audio.select(routes[index % routes.count])
  }

  // MARK: - Fin

  /** `notify` : le serveur ne le sait pas encore ; `local` : la personne a raccroche ici. */
  func finish(_ reason: String, notify: Bool = true, local: Bool = false) {
    guard snapshot.isActive else { return }
    [limit, absence, cut, silence, sound, confirmation, retry, beat].forEach { $0.cancel() }
    ringback.play(false)
    engine.leave()
    answering?.fail()
    answering = nil
    system.end(call.uuid, reason: local ? nil : Self.systemReason(reason))
    audio.release()
    update {
      $0.phase = .ended
      $0.endReason = reason
      $0.unreachable = reason == CallEnd.unreachable || ($0.unreachable && reason != CallEnd.cancelled)
    }
    guard notify else { return endBackground() }
    api.end(reason == CallEnd.microphone ? CallEnd.failed : reason) { self.endBackground() }
  }

  private static func systemReason(_ reason: String) -> CXCallEndedReason {
    switch reason {
    case CallEnd.elsewhere: return .answeredElsewhere
    case CallEnd.noAnswer: return .unanswered
    case CallEnd.lost, CallEnd.failed, CallEnd.microphone: return .failed
    default: return .remoteEnded
    }
  }

  private func endBackground() {
    guard background != .invalid else { return }
    UIApplication.shared.endBackgroundTask(background)
    background = .invalid
  }

  // MARK: - Serveur

  /** Reponse du serveur, ou socket relaye par l'app. */
  func onServerState(_ state: ServerCallState) {
    guard state.callId == call.callId, snapshot.isActive else { return }
    if state.status == "ended" {
      finish(state.endReason ?? CallEnd.hangup, notify: false)
    } else if state.status == "accepted" {
      if call.isCaller {
        peerAnswered()
      } else if let device = state.answeredDeviceId, device != config.deviceId {
        finish(CallEnd.elsewhere, notify: false)
      }
    } else if call.isCaller, state.remoteRinging {
      peerRings()
    }
  }

  /** Dit au serveur que ce telephone suit l'appel, et lit l'etat de l'autre. */
  private func sync() {
    guard snapshot.isActive else { return }
    let phase: String
    switch snapshot.phase {
    case .connected: phase = "connected"
    case .connecting: phase = "connecting"
    default: phase = "ringing"
    }
    api.sync(phase) { [weak self] reply in
      guard let self, self.snapshot.isActive else { return }
      if let state = reply.state {
        self.onServerState(state)
      } else if reply.httpCode == 401 || reply.httpCode == 404 {
        self.finish(CallEnd.failed, notify: false)
      }
      guard self.snapshot.isActive else { return }
      self.beat.start(after: self.snapshot.phase == .connected ? 15 : 2) { [weak self] in self?.sync() }
    }
  }

  private func accept() {
    api.accept { [weak self] reply in
      guard let self, self.snapshot.isActive else { return }
      if reply.accepted {
        self.engine.join()
      } else if reply.code == "answered_elsewhere" {
        self.finish(CallEnd.elsewhere, notify: false)
      } else if reply.reached {
        self.finish(reply.state?.endReason ?? CallEnd.failed, notify: false)
      } else {
        self.retry.start(after: 1) { [weak self] in self?.accept() }
      }
    }
  }

  private func peerRings() {
    guard snapshot.phase == .outgoing, !snapshot.remoteRinging else { return }
    limitRinging(call.ringSeconds)
    update {
      $0.remoteRinging = true
      $0.unreachable = false
    }
  }

  private func peerAnswered() {
    guard snapshot.phase == .outgoing else { return }
    limit.cancel()
    expectPeer(within: 20)
    update {
      $0.phase = .connecting
      $0.remoteRinging = true
      $0.unreachable = false
    }
  }

  private func limitRinging(_ seconds: Int) {
    limit.start(after: TimeInterval(seconds)) { [weak self] in self?.finish(CallEnd.noAnswer) }
  }

  private func expectPeer(within seconds: TimeInterval) {
    absence.start(after: seconds) { [weak self] in self?.finish(CallEnd.lost) }
  }

  // MARK: - Voix

  func engineJoined() {
    confirmAnswer()
    expectSound(after: 2)
  }

  func peerJoined() {
    guard snapshot.isActive else { return }
    absence.cancel()
    guard snapshot.connectedAt == nil else { return update { $0.link = .good } }
    if call.isCaller { system.connected(call.uuid) }
    limit.start(after: TimeInterval(call.maxSeconds)) { [weak self] in self?.finish(CallEnd.maxDuration) }
    update {
      $0.phase = .connected
      $0.connectedAt = Date()
      $0.remoteRinging = true
      $0.unreachable = false
      $0.link = .good
    }
  }

  func peerLeft(dropped: Bool) {
    guard dropped else { return finish(CallEnd.hangup) }
    expectPeer(within: 15)
    update { $0.link = .reconnecting }
  }

  func engineLink(_ link: CallLink) {
    if link != .reconnecting {
      cut.cancel()
    } else if !cut.isRunning {
      cut.start(after: 40) { [weak self] in self?.finish(CallEnd.lost) }
    }
    // Notre reseau va bien, mais l'autre n'est toujours pas revenu.
    let waiting = snapshot.phase == .connected && absence.isRunning
    update { $0.link = waiting ? .reconnecting : link }
  }

  func engineFailed() { finish(CallEnd.failed) }

  // MARK: - Son

  /** iOS ouvre ou ferme le son (un autre appel peut le prendre un moment). */
  func soundChanged(open: Bool) {
    guard snapshot.isActive else { return }
    audible = open
    if open {
      sound.cancel()
      audio.activated()
    }
    refreshSound()
  }

  private func prepareAudio() {
    audio.prepare()
    ready = true
    refreshSound()
  }

  private func confirmAnswer() {
    guard let answering else { return }
    self.answering = nil
    confirmation.cancel()
    answering.fulfill()
  }

  /** iOS ouvre le son de l'appel ; s'il ne le fait pas, l'app s'en charge. */
  private func expectSound(after seconds: TimeInterval) {
    guard snapshot.isActive, !audible else { return }
    sound.start(after: seconds) { [weak self] in
      guard let self, self.ready, !self.audible else { return }
      self.audio.activate()
      self.audible = true
      self.refreshSound()
    }
  }

  /** Tonalite pendant que l'autre sonne, puis le micro : jamais les deux a la fois. */
  private func refreshSound() {
    let talking = snapshot.phase == .connecting || snapshot.phase == .connected
    let waiting = snapshot.phase == .outgoing && snapshot.remoteRinging
    ringback.play(audible && waiting)
    engine.setAudio(audible && ready && talking)
  }

  private func update(_ change: (inout CallSnapshot) -> Void) {
    var next = snapshot
    change(&next)
    guard next != snapshot else { return }
    snapshot = next
    refreshSound()
    // Telephone a l'oreille : l'ecran s'eteint, la joue n'appuie sur rien.
    UIDevice.current.isProximityMonitoringEnabled =
      next.isActive && next.phase != .incoming && next.route == .earpiece
    onChange?(next)
  }
}

import AgoraRtcKit
import Foundation

/** Ce que la voix annonce a l'appel, toujours sur le fil principal. */
protocol CallEngineEvents: AnyObject {
  func engineJoined()
  func peerJoined()
  /** `dropped` : son reseau a coupe, il peut revenir ; sinon il a raccroche. */
  func peerLeft(dropped: Bool)
  func engineLink(_ link: CallLink)
  func engineFailed()
}

/** Agora n'accepte qu'un moteur a la fois et le libere en differe : le suivant attend. */
private enum EngineSlot {
  private static var releasing: UUID?
  private static var waiting: (() -> Void)?

  static func whenFree(_ start: @escaping () -> Void) {
    if releasing == nil { start() } else { waiting = start }
  }

  static func release() {
    let release = UUID()
    releasing = release
    let freed: () -> Void = {
      DispatchQueue.main.async {
        guard releasing == release else { return }
        releasing = nil
        let start = waiting
        waiting = nil
        start?()
      }
    }
    AgoraRtcEngineKit.destroy(freed)
    // Reponse jamais recue : un appel ne reste pas bloque derriere le precedent.
    DispatchQueue.main.asyncAfter(deadline: .now() + 3, execute: freed)
  }
}

/**
 La voix de l'appel (Agora). CallKit possede la session audio : Agora ne la regle jamais et
 n'ouvre le micro que quand on le lui dit (`setAudio`).
 */
final class CallEngine: NSObject, AgoraRtcEngineDelegate {
  private weak var events: CallEngineEvents?
  private let call: CallCredentials
  private var engine: AgoraRtcEngineKit?

  private var opening = false
  private var joined = false
  private var left = false
  private var audio = false
  private var muted = false

  private var reconnecting = false
  /** Qualite mauvaise de notre cote, puis du cote de l'autre. */
  private var weakHere = false
  private var weakThere = false

  init(_ call: CallCredentials, _ events: CallEngineEvents) {
    self.call = call
    self.events = events
  }

  /** Entre dans le canal ; un echec arrive par `engineFailed`. */
  func join() {
    guard !opening, !left else { return }
    opening = true
    EngineSlot.whenFree { [weak self] in self?.open() }
  }

  /** Ouvre (ou ferme) le micro et l'ecoute. */
  func setAudio(_ on: Bool) {
    guard audio != on else { return }
    audio = on
    applyAudio()
  }

  func setMuted(_ muted: Bool) {
    self.muted = muted
    if audio { engine?.muteLocalAudioStream(muted) }
  }

  func leave() {
    guard !left else { return }
    left = true
    guard let engine else { return }
    self.engine = nil
    engine.leaveChannel(nil)
    EngineSlot.release()
  }

  private func open() {
    guard !left else { return }
    let config = AgoraRtcEngineConfig()
    config.appId = call.appId
    config.channelProfile = .communication
    let log = AgoraLogConfig()
    log.level = .warn
    log.fileSizeInKB = 512
    config.logConfig = log

    let engine = AgoraRtcEngineKit.sharedEngine(with: config, delegate: self)
    self.engine = engine
    engine.setAudioSessionOperationRestriction(.all)
    applyAudio()

    let options = AgoraRtcChannelMediaOptions()
    options.channelProfile = .communication
    options.clientRoleType = .broadcaster
    options.publishMicrophoneTrack = true
    options.publishCameraTrack = false
    options.autoSubscribeAudio = true
    options.autoSubscribeVideo = false
    // `joinSuccess` rempli empecherait l'appel de `didJoinChannel`.
    let result = engine.joinChannel(
      byToken: call.token,
      channelId: call.channel,
      uid: call.uid,
      mediaOptions: options,
      joinSuccess: nil
    )
    if result != 0 { onMain { $0.events?.engineFailed() } }
  }

  private func applyAudio() {
    guard let engine else { return }
    if audio {
      engine.enableAudio()
      // `enableAudio` rouvre le micro : le choix de la personne est repose.
      engine.muteLocalAudioStream(muted)
    } else {
      engine.disableAudio()
    }
  }

  /** Les evenements d'Agora arrivent sur un autre fil ; apres le depart, ils ne comptent plus. */
  private func onMain(_ action: @escaping (CallEngine) -> Void) {
    DispatchQueue.main.async { [weak self] in
      guard let self, !self.left else { return }
      action(self)
    }
  }

  private func publishLink() {
    let weak = weakHere || weakThere
    events?.engineLink(reconnecting ? .reconnecting : weak ? .weak : .good)
  }

  private func entered() {
    joined = true
    events?.engineJoined()
  }

  // MARK: - AgoraRtcEngineDelegate

  func rtcEngine(
    _ engine: AgoraRtcEngineKit, didJoinChannel channel: String, withUid uid: UInt, elapsed: Int
  ) {
    onMain { $0.entered() }
  }

  func rtcEngine(
    _ engine: AgoraRtcEngineKit, didRejoinChannel channel: String, withUid uid: UInt, elapsed: Int
  ) {
    onMain { $0.entered() }
  }

  func rtcEngine(_ engine: AgoraRtcEngineKit, didJoinedOfUid uid: UInt, elapsed: Int) {
    onMain { $0.events?.peerJoined() }
  }

  func rtcEngine(
    _ engine: AgoraRtcEngineKit, didOfflineOfUid uid: UInt, reason: AgoraUserOfflineReason
  ) {
    let dropped = reason == .dropped
    onMain {
      $0.weakThere = false
      $0.events?.peerLeft(dropped: dropped)
    }
  }

  func rtcEngine(
    _ engine: AgoraRtcEngineKit, connectionChangedTo state: AgoraConnectionState,
    reason: AgoraConnectionChangedReason
  ) {
    onMain {
      switch state {
      case .connected:
        $0.reconnecting = false
        $0.publishLink()
      case .reconnecting:
        $0.reconnecting = $0.joined
        $0.publishLink()
      case .failed:
        $0.events?.engineFailed()
      default:
        break
      }
    }
  }

  func rtcEngine(
    _ engine: AgoraRtcEngineKit, networkQuality uid: UInt, txQuality: AgoraNetworkQuality,
    rxQuality: AgoraNetworkQuality
  ) {
    // De « mauvaise » (4) a « coupee » (6) ; au-dela, la mesure n'existe pas.
    let weak = [txQuality, rxQuality].contains { (4...6).contains($0.rawValue) }
    onMain {
      if uid == 0 { $0.weakHere = weak } else { $0.weakThere = weak }
      $0.publishLink()
    }
  }
}

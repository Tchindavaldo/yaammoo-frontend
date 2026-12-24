import Foundation

/** Ou en est l'appel, vu de ce telephone (noms lus par `modules/voice-call/index.ts`). */
enum CallPhase: String {
  case idle, outgoing, incoming, connecting, connected, ended
}

enum CallLink: String {
  case good, weak, reconnecting
}

enum CallRoute: String {
  case earpiece, speaker, bluetooth, headset
}

/** Raisons de fin : celles du serveur, plus `elsewhere` et `microphone`, propres au telephone. */
enum CallEnd {
  static let hangup = "hangup"
  static let cancelled = "cancelled"
  static let declined = "declined"
  static let busy = "busy"
  static let noAnswer = "no_answer"
  static let unreachable = "unreachable"
  static let lost = "lost"
  static let failed = "failed"
  static let maxDuration = "max_duration"
  static let elsewhere = "elsewhere"
  static let microphone = "microphone"
}

/** Photo de l'appel a un instant : tout ce que l'ecran, CallKit et le JavaScript affichent. */
struct CallSnapshot: Equatable {
  var phase: CallPhase = .idle
  var credentials: CallCredentials?
  /** Le telephone de l'autre sonne vraiment : sa connexion est active. */
  var remoteRinging = false
  /** Aucun signal de l'autre telephone : l'appel par l'operateur est propose. */
  var unreachable = false
  /** Debut de la conversation. */
  var connectedAt: Date?
  var muted = false
  var link: CallLink = .good
  var route: CallRoute = .earpiece
  /** Sorties possibles, dans l'ordre du bouton. */
  var routes: [CallRoute] = [.earpiece, .speaker]
  var bluetoothName = ""
  var endReason: String?

  /** Un appel occupe ce telephone ; un appel termine mais encore affiche ne compte pas. */
  var isActive: Bool { phase != .idle && phase != .ended }

  /** Numero a composer avec l'operateur, quand internet ne joint pas l'autre. */
  var phoneFallback: String? {
    guard unreachable, let phone = credentials?.peerPhone, !phone.isEmpty else { return nil }
    return phone
  }

  /** Vers le JavaScript : jamais le jeton, la cle ni le numero de l'autre. */
  func toMap() -> [String: Any] {
    func orNull(_ value: Any?) -> Any { value ?? NSNull() }
    return [
      "phase": phase.rawValue,
      "callId": orNull(credentials?.callId),
      "orderId": orNull(credentials?.orderId),
      "peerName": orNull(credentials?.peerName),
      "peerRole": orNull(credentials.map { $0.peerIsDriver ? "driver" : "client" }),
      "remoteRinging": remoteRinging,
      "unreachable": unreachable,
      "connectedAt": connectedAt.map { ($0.timeIntervalSince1970 * 1_000).rounded() } ?? 0,
      "muted": muted,
      "link": link.rawValue,
      "route": route.rawValue,
      "endReason": orNull(endReason),
    ]
  }
}

/** Phrases affichees pendant l'appel, sur notre ecran et sur celui du systeme. */
enum CallText {
  static func role(_ call: CallCredentials, _ config: CallConfig) -> String {
    config.label(call.peerIsDriver ? .driver : .client)
  }

  /** Le nom de l'autre, son role s'il n'en a pas donne. */
  static func name(_ call: CallCredentials, _ config: CallConfig) -> String {
    call.peerName.isEmpty ? role(call, config) : call.peerName
  }

  /** Sous le nom : le role (sauf s'il sert deja de nom), puis la commande. */
  static func subtitle(_ call: CallCredentials, _ config: CallConfig) -> String {
    [call.peerName.isEmpty ? "" : role(call, config), call.orderLabel]
      .filter { !$0.isEmpty }
      .joined(separator: " · ")
  }

  /** Ecran d'appel du systeme : une seule ligne, qui dit aussi pourquoi on appelle. */
  static func caller(_ call: CallCredentials, _ config: CallConfig) -> String {
    call.peerName.isEmpty ? role(call, config) : "\(call.peerName) · \(role(call, config))"
  }

  /** Pendant la conversation, l'ecran montre la duree a la place. */
  static func status(_ snapshot: CallSnapshot, _ config: CallConfig) -> String {
    switch snapshot.phase {
    case .idle: return config.label(.ended)
    case .incoming: return config.label(.incoming)
    case .outgoing:
      if snapshot.remoteRinging { return config.label(.ringing) }
      return snapshot.unreachable ? unreachable(snapshot, config) : config.label(.calling)
    case .connecting: return config.label(.connecting)
    case .connected: return config.label(.ongoing)
    case .ended: return snapshot.unreachable ? unreachable(snapshot, config) : ended(snapshot, config)
    }
  }

  private static func unreachable(_ snapshot: CallSnapshot, _ config: CallConfig) -> String {
    let isDriver = snapshot.credentials?.peerIsDriver ?? false
    return config.label(isDriver ? .driverUnreachable : .clientUnreachable)
  }

  private static func ended(_ snapshot: CallSnapshot, _ config: CallConfig) -> String {
    switch snapshot.endReason ?? CallEnd.hangup {
    case CallEnd.declined: return config.label(.declined)
    case CallEnd.busy: return config.label(.busy)
    case CallEnd.noAnswer: return config.label(.noAnswer)
    case CallEnd.lost: return config.label(.lost)
    case CallEnd.failed: return config.label(.failed)
    case CallEnd.maxDuration: return config.label(.maxDuration)
    case CallEnd.elsewhere: return config.label(.elsewhere)
    case CallEnd.microphone: return config.label(.microphoneNeeded)
    default: return config.label(.ended)
    }
  }
}

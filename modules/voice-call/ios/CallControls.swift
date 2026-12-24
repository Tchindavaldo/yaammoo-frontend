import SwiftUI

/** Boutons du bas : repondre ou refuser, puis micro, raccrocher et sortie du son. */
struct CallControls: View {
  let snapshot: CallSnapshot
  let config: CallConfig
  let actions: CallActions

  private static let main: CGFloat = 72

  var body: some View {
    HStack(alignment: .top, spacing: 8) {
      if snapshot.phase == .incoming {
        round("phone.down.fill", .decline, .danger, actions.hangUp)
        round("phone.fill", .answer, .answer, actions.answer)
      } else if snapshot.isActive {
        microphone
        round("phone.down.fill", .hangUp, .danger, actions.hangUp)
        output
      } else if snapshot.phoneFallback != nil {
        CallButton(
          icon: "xmark", label: config.label(.close), config: config, action: actions.close
        )
      }
    }
    .frame(maxWidth: .infinity, minHeight: 112, alignment: .top)
    .padding(EdgeInsets(top: 12, leading: 16, bottom: 24, trailing: 16))
  }

  private func round(
    _ icon: String, _ label: CallLabel, _ color: CallColor, _ action: @escaping () -> Void
  ) -> some View {
    CallButton(
      icon: icon, label: config.label(label), config: config, size: Self.main, disc: color,
      action: action
    )
  }

  private var microphone: some View {
    CallButton(
      icon: snapshot.muted ? "mic.slash.fill" : "mic.fill",
      label: config.label(snapshot.muted ? .microphoneOff : .microphone),
      config: config, isOn: snapshot.muted, action: actions.toggleMuted
    )
  }

  /** Une seule autre sortie : un bouton marche/arret ; plusieurs : la sortie en cours. */
  private var output: some View {
    let icon: String
    let label: String
    switch snapshot.route {
    case .bluetooth:
      icon = "headphones"
      label = snapshot.bluetoothName.isEmpty ? config.label(.bluetooth) : snapshot.bluetoothName
    case .headset:
      icon = "headphones"
      label = config.label(.headset)
    case .speaker:
      icon = "speaker.wave.2.fill"
      label = config.label(.speaker)
    case .earpiece:
      icon = "speaker.wave.2.fill"
      label = config.label(snapshot.routes.count > 2 ? .earpiece : .speaker)
    }
    return CallButton(
      icon: icon, label: label, config: config, isOn: snapshot.route != .earpiece,
      isEnabled: snapshot.routes.count > 1, action: actions.nextRoute
    )
  }
}

/** Disque, icone et nom : toute la colonne se touche. */
struct CallButton: View {
  let icon: String
  let label: String
  let config: CallConfig
  var size: CGFloat = 60
  var disc: CallColor = .fill
  var isOn = false
  var isEnabled = true
  let action: () -> Void

  var body: some View {
    Button(action: action) {
      VStack(spacing: 8) {
        Image(systemName: icon)
          .font(.system(size: 28))
          .foregroundColor(Color(uiColor: config.color(isOn ? .background : .text)))
          .frame(width: size, height: size)
          .background(Circle().fill(Color(uiColor: config.color(isOn ? .text : disc))))
          .frame(height: 72)
          .accessibilityHidden(true)
        Text(label)
          .font(.footnote)
          .foregroundColor(Color(uiColor: config.color(.muted)))
          .multilineTextAlignment(.center)
          .lineLimit(2)
      }
      .frame(maxWidth: .infinity)
      .contentShape(Rectangle())
    }
    .buttonStyle(CallPress())
    .disabled(!isEnabled)
    .opacity(isEnabled ? 1 : 0.4)
    .accessibilityAddTraits(isOn ? .isSelected : [])
  }
}

/** Retour au toucher, sans le style par defaut d'iOS. */
struct CallPress: ButtonStyle {
  func makeBody(configuration: Configuration) -> some View {
    configuration.label.opacity(configuration.isPressed ? 0.6 : 1)
  }
}

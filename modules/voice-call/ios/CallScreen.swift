import SwiftUI

/** Ce que l'ecran montre, remplace a chaque changement de l'appel. */
final class CallScreenModel: ObservableObject {
  @Published var snapshot = CallSnapshot()
  @Published var config = CallConfig()
}

/** Gestes de l'ecran d'appel. */
struct CallActions {
  let answer: () -> Void
  let hangUp: () -> Void
  let toggleMuted: () -> Void
  let nextRoute: () -> Void
  let minimize: () -> Void
  let close: () -> Void
  let callByPhone: () -> Void
}

/** Ecran d'appel, le meme que sur Android : qui, ou en est l'appel, et trois boutons. */
struct CallScreen: View {
  @ObservedObject var model: CallScreenModel
  let actions: CallActions

  private var snapshot: CallSnapshot { model.snapshot }
  private var config: CallConfig { model.config }

  var body: some View {
    VStack(spacing: 0) {
      topBar
      GeometryReader { area in
        ScrollView {
          person
            .padding(.horizontal, 24)
            .padding(.vertical, 8)
            .frame(maxWidth: .infinity, minHeight: area.size.height)
        }
      }
      CallControls(snapshot: snapshot, config: config, actions: actions)
    }
    .background(color(.background).ignoresSafeArea())
    .dynamicTypeSize(...DynamicTypeSize.accessibility1)
  }

  private func color(_ name: CallColor) -> Color { Color(uiColor: config.color(name)) }

  // MARK: - Haut

  /** Pendant la sonnerie d'un appel recu, il faut d'abord repondre ou refuser. */
  private var canMinimize: Bool { snapshot.isActive && snapshot.phase != .incoming }

  private var topBar: some View {
    HStack {
      Button(action: actions.minimize) {
        Image(systemName: "chevron.down")
          .font(.system(size: 18, weight: .semibold))
          .foregroundColor(color(.text))
          .frame(width: 44, height: 44)
          .background(Circle().fill(color(.fill)))
      }
      .buttonStyle(CallPress())
      .accessibilityLabel(config.label(.minimize))
      .opacity(canMinimize ? 1 : 0)
      .disabled(!canMinimize)
      .accessibilityHidden(!canMinimize)
      Spacer()
    }
    .padding(.horizontal, 16)
    .padding(.vertical, 12)
  }

  // MARK: - Centre

  private var person: some View {
    VStack(spacing: 0) {
      CallAvatar(
        name: snapshot.credentials?.peerName ?? "",
        waving: snapshot.phase == .incoming || (snapshot.phase == .outgoing && snapshot.remoteRinging),
        ink: color(.text),
        fill: color(.fill)
      )
      if let call = snapshot.credentials {
        Text(CallText.name(call, config))
          .font(.title.bold())
          .foregroundColor(color(.text))
          .lineLimit(2)
          .padding(.top, 4)
        Text(CallText.subtitle(call, config))
          .font(.subheadline)
          .foregroundColor(color(.muted))
          .padding(.top, 4)
      }
      status
        .font(.body)
        .padding(.top, 16)
      badge
        .padding(.top, 12)
      if snapshot.phoneFallback != nil {
        phoneCard
          .padding(.top, 16)
      }
    }
    .multilineTextAlignment(.center)
  }

  @ViewBuilder private var status: some View {
    if snapshot.phase == .connected, let start = snapshot.connectedAt {
      Text(start, style: .timer)
        .monospacedDigit()
        .foregroundColor(color(.text))
    } else {
      Text(CallText.status(snapshot, config))
        .foregroundColor(color(snapshot.unreachable ? .warning : .text))
    }
  }

  // MARK: - Connexion de l'autre

  private struct Presence {
    let label: CallLabel
    let color: CallColor
  }

  /** `nil` tant que l'autre telephone n'a pas donne signe de vie. */
  private var presence: Presence? {
    guard snapshot.isActive, snapshot.phase != .incoming else { return nil }
    if snapshot.link == .reconnecting { return Presence(label: .reconnecting, color: .warning) }
    let isCaller = snapshot.credentials?.isCaller ?? false
    guard snapshot.phase == .connected || (isCaller && snapshot.remoteRinging) else { return nil }
    if snapshot.link == .weak { return Presence(label: .weak, color: .warning) }
    return Presence(label: .online, color: .online)
  }

  /** Invisible plutot qu'absent : l'ecran ne saute pas quand il apparait. */
  private var badge: some View {
    let shown = presence ?? Presence(label: .online, color: .online)
    return HStack(spacing: 8) {
      Circle()
        .fill(color(shown.color))
        .frame(width: 9, height: 9)
      Text(config.label(shown.label))
        .font(.footnote.bold())
        .foregroundColor(color(shown.color))
    }
    .padding(EdgeInsets(top: 6, leading: 12, bottom: 6, trailing: 14))
    .background(Capsule().fill(color(shown.color).opacity(0.16)))
    .accessibilityElement(children: .combine)
    .opacity(presence == nil ? 0 : 1)
    .accessibilityHidden(presence == nil)
  }

  // MARK: - Repli par telephone

  private var phoneCard: some View {
    VStack(spacing: 0) {
      if snapshot.isActive {
        Text(config.label(.stillTrying))
          .font(.footnote)
          .foregroundColor(color(.muted))
          .padding(.bottom, 12)
      }
      Button(action: actions.callByPhone) {
        HStack(spacing: 8) {
          Image(systemName: "phone.fill")
            .accessibilityHidden(true)
          Text(config.label(.callByPhone))
        }
        .font(.callout.bold())
        .foregroundColor(color(.text))
        .padding(.horizontal, 16)
        .frame(maxWidth: .infinity, minHeight: 50)
        .background(RoundedRectangle(cornerRadius: 25).fill(color(.accent)))
      }
      .buttonStyle(CallPress())
      Text(config.label(.phoneCost))
        .font(.footnote)
        .foregroundColor(color(.muted))
        .padding(.top, 10)
    }
    .padding(16)
    .frame(maxWidth: .infinity)
    .background(RoundedRectangle(cornerRadius: 20).fill(color(.fill)))
  }
}

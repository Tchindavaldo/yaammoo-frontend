import SwiftUI

/** Initiales de l'autre ; des ondes partent du disque pendant que ca sonne. */
struct CallAvatar: View {
  let name: String
  let waving: Bool
  let ink: Color
  let fill: Color

  @Environment(\.accessibilityReduceMotion) private var reduceMotion

  private static let size: CGFloat = 176
  private static let disc: CGFloat = 116
  private static let period: TimeInterval = 2.4

  var body: some View {
    ZStack {
      if waving, !reduceMotion { waves }
      Circle()
        .fill(fill)
        .frame(width: Self.disc, height: Self.disc)
      face
    }
    .frame(width: Self.size, height: Self.size)
    .accessibilityHidden(true)
  }

  @ViewBuilder private var face: some View {
    if initials.isEmpty {
      Image(systemName: "person.fill")
        .font(.system(size: 52))
        .foregroundColor(ink)
    } else {
      Text(initials)
        .font(.system(size: 42, weight: .bold))
        .foregroundColor(ink)
    }
  }

  private var waves: some View {
    TimelineView(.animation) { timeline in
      let elapsed = timeline.date.timeIntervalSinceReferenceDate / Self.period
      ZStack {
        wave(elapsed)
        wave(elapsed + 0.5)
      }
    }
  }

  private func wave(_ elapsed: Double) -> some View {
    let progress = elapsed.truncatingRemainder(dividingBy: 1)
    let diameter = Self.disc + (Self.size - Self.disc) * CGFloat(progress)
    return Circle()
      .fill(ink.opacity(0.18 * (1 - progress)))
      .frame(width: diameter, height: diameter)
  }

  /** Deux lettres au plus ; un nom sans lettre (numero) laisse la silhouette. */
  private var initials: String {
    name.split(separator: " ")
      .compactMap { $0.first }
      .filter { $0.isLetter }
      .prefix(2)
      .map { String($0).uppercased() }
      .joined()
  }
}

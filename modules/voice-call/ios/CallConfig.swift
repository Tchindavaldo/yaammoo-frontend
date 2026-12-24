import ExpoModulesCore
import UIKit

/** Ce que l'app transmet a chaque ouverture (`configure`). */
struct CallConfigRecord: Record {
  @Field var apiUrl: String = ""
  @Field var appVersion: String = ""
  @Field var deviceId: String = ""
  /** `nil` a la deconnexion : ce telephone ne prend plus d'appel. */
  @Field var userId: String? = nil
  @Field var labels: [String: String] = [:]
  /** Couleurs passees par `processColor` (entiers ARGB). */
  @Field var theme: [String: Double] = [:]
}

/** Couleurs de l'ecran d'appel : celles du theme de l'app, un repli neutre avant. */
enum CallColor: String {
  case background, text, muted, fill, accent, online, warning, answer, danger

  var neutral: UIColor {
    switch self {
    case .background: return .black
    case .text: return .white
    case .muted: return .lightGray
    case .fill, .accent: return .darkGray
    case .online, .answer: return .systemGreen
    case .warning: return .systemYellow
    case .danger: return .systemRed
    }
  }
}

/**
 Reglages gardes sur le telephone : il sonne aussi quand le JavaScript ne tourne pas.
 Aucun secret ici, la cle de chaque appel arrive avec l'appel.
 */
struct CallConfig {
  var apiUrl = ""
  var appVersion = ""
  var deviceId = ""
  /** Vide quand personne n'est connecte. */
  var userId = ""
  var labels: [String: String] = [:]
  var theme: [String: Double] = [:]

  private static let key = "voice-call.config"

  init(_ record: CallConfigRecord) {
    apiUrl = record.apiUrl.hasSuffix("/") ? String(record.apiUrl.dropLast()) : record.apiUrl
    appVersion = record.appVersion
    deviceId = record.deviceId
    userId = record.userId ?? ""
    labels = record.labels
    theme = record.theme
  }

  /** Les derniers reglages connus, vides a la premiere ouverture. */
  init() {
    guard let saved = UserDefaults.standard.dictionary(forKey: Self.key) else { return }
    apiUrl = saved["apiUrl"] as? String ?? ""
    appVersion = saved["appVersion"] as? String ?? ""
    deviceId = saved["deviceId"] as? String ?? ""
    userId = saved["userId"] as? String ?? ""
    labels = saved["labels"] as? [String: String] ?? [:]
    theme = saved["theme"] as? [String: Double] ?? [:]
  }

  func save() {
    let values: [String: Any] = [
      "apiUrl": apiUrl,
      "appVersion": appVersion,
      "deviceId": deviceId,
      "userId": userId,
      "labels": labels,
      "theme": theme,
    ]
    UserDefaults.standard.set(values, forKey: Self.key)
  }

  func label(_ label: CallLabel) -> String {
    labels[label.rawValue] ?? label.french
  }

  func color(_ color: CallColor) -> UIColor {
    guard let value = theme[color.rawValue] else { return color.neutral }
    let argb = UInt32(truncatingIfNeeded: Int64(value))
    return UIColor(
      red: CGFloat((argb >> 16) & 0xFF) / 255,
      green: CGFloat((argb >> 8) & 0xFF) / 255,
      blue: CGFloat(argb & 0xFF) / 255,
      alpha: CGFloat((argb >> 24) & 0xFF) / 255
    )
  }
}

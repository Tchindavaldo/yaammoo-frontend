import AVFoundation
import UIKit

/**
 Session audio de l'appel. CallKit l'ouvre et la ferme ; ici on choisit son mode et sa
 sortie. Les sons de l'app (notes vocales, sons du chat) reglent la meme session : elle est
 reprise s'ils la changent pendant l'appel, puis rendue comme elle etait.
 */
final class CallAudio {
  struct Output: Equatable {
    var route: CallRoute
    /** Sorties possibles, dans l'ordre du bouton. */
    var routes: [CallRoute]
    var bluetoothName: String
  }

  var onOutput: ((Output) -> Void)?

  private let session = AVAudioSession.sharedInstance()
  private var previous: (
    category: AVAudioSession.Category, mode: AVAudioSession.Mode, options: AVAudioSession.CategoryOptions
  )?
  private var observer: NSObjectProtocol?
  private var active = false
  private var openedHere = false
  /** Sortie en cours ou demandee ; `nil` : iOS decide (Bluetooth, casque ou oreille). */
  private var chosen: CallRoute?

  private static let options: AVAudioSession.CategoryOptions = {
    #if compiler(>=6.2)
    return [.allowBluetoothHFP]
    #else
    return [.allowBluetooth]
    #endif
  }()

  /** Avant de confirmer l'appel au systeme : il ouvrira la session dans ce mode. */
  func prepare() {
    guard previous == nil else { return }
    previous = (session.category, session.mode, session.categoryOptions)
    configure()
    observer = NotificationCenter.default.addObserver(
      forName: AVAudioSession.routeChangeNotification, object: session, queue: .main
    ) { [weak self] _ in self?.routeChanged() }
    publish()
  }

  /** Le systeme vient d'ouvrir la session. */
  func activated() {
    active = true
    apply()
    publish()
  }

  /** Le systeme ne l'a pas ouverte (appel refuse par CallKit) : l'app le fait elle-meme. */
  func activate() {
    openedHere = true
    try? session.setActive(true)
    activated()
  }

  func select(_ route: CallRoute) {
    chosen = route
    apply()
    publish()
  }

  func release() {
    guard let previous else { return }
    if let observer { NotificationCenter.default.removeObserver(observer) }
    observer = nil
    active = false
    try? session.overrideOutputAudioPort(.none)
    try? session.setPreferredInput(nil)
    if openedHere { try? session.setActive(false, options: .notifyOthersOnDeactivation) }
    try? session.setCategory(previous.category, mode: previous.mode, options: previous.options)
    self.previous = nil
  }

  private func configure() {
    try? session.setCategory(.playAndRecord, mode: .voiceChat, options: Self.options)
  }

  private func apply() {
    guard let chosen else { return }
    switch chosen {
    case .speaker:
      try? session.overrideOutputAudioPort(.speaker)
    case .bluetooth:
      try? session.overrideOutputAudioPort(.none)
      try? session.setPreferredInput(bluetooth)
    case .earpiece:
      try? session.overrideOutputAudioPort(.none)
      try? session.setPreferredInput(input(.builtInMic))
    case .headset:
      try? session.overrideOutputAudioPort(.none)
      try? session.setPreferredInput(nil)
    }
  }

  private func routeChanged() {
    guard session.category == .playAndRecord, session.mode == .voiceChat else {
      // Un son de l'app a repris la session : sans micro, l'autre n'entendrait plus rien.
      configure()
      if active { try? session.setActive(true) }
      apply()
      return publish()
    }
    // Casque branche, Bluetooth allume, bouton de l'ecran du systeme : on suit.
    if active { chosen = current }
    publish()
  }

  private func publish() {
    let wired = current == .headset || input(.headsetMic) != nil
    var routes: [CallRoute] = wired ? [.headset] : Self.hasEarpiece ? [.earpiece] : []
    routes.append(.speaker)
    if bluetooth != nil || current == .bluetooth { routes.append(.bluetooth) }
    onOutput?(Output(route: current, routes: routes, bluetoothName: bluetooth?.portName ?? ""))
  }

  /** Sortie reelle ; avant l'ouverture de la session, celle qui sera prise. */
  private var current: CallRoute {
    guard active, let output = session.currentRoute.outputs.first else { return chosen ?? .earpiece }
    switch output.portType {
    case .builtInReceiver: return .earpiece
    case .builtInSpeaker: return .speaker
    case .bluetoothHFP, .bluetoothA2DP, .bluetoothLE: return .bluetooth
    default: return .headset
    }
  }

  private var bluetooth: AVAudioSessionPortDescription? {
    input(.bluetoothHFP) ?? input(.bluetoothLE)
  }

  private func input(_ type: AVAudioSession.Port) -> AVAudioSessionPortDescription? {
    session.availableInputs?.first { $0.portType == type }
  }

  /** L'iPad n'a pas d'ecouteur d'oreille. */
  private static var hasEarpiece: Bool { UIDevice.current.userInterfaceIdiom == .phone }
}

/** Autorisation du micro, demandee une seule fois par iOS. */
enum CallMicrophone {
  static var isGranted: Bool {
    if #available(iOS 17.0, *) {
      return AVAudioApplication.shared.recordPermission == .granted
    }
    return AVAudioSession.sharedInstance().recordPermission == .granted
  }

  /** Repond aussitot si la personne a deja choisi. */
  static func request(_ done: @escaping (Bool) -> Void) {
    let answered: (Bool) -> Void = { granted in
      DispatchQueue.main.async { done(granted) }
    }
    if #available(iOS 17.0, *) {
      AVAudioApplication.requestRecordPermission(completionHandler: answered)
    } else {
      AVAudioSession.sharedInstance().requestRecordPermission(answered)
    }
  }
}

import SwiftUI
import UIKit

/**
 Fenetre de l'ecran d'appel, au-dessus de l'app et de ses feuilles. Elle ne prend jamais la
 main sur le clavier ni sur la fenetre de l'app : fermee, tout est comme avant.
 */
final class CallWindow {
  private unowned let manager: CallManager
  private let model = CallScreenModel()
  private var window: UIWindow?
  /** L'ecran doit etre visible des que l'app l'est. */
  private var wanted = false
  private var statusBar: UIStatusBarStyle = .default

  private static let fade: TimeInterval = 0.2

  init(_ manager: CallManager) {
    self.manager = manager
    // Repondu telephone verrouille : l'ecran s'ouvre quand l'app revient devant.
    NotificationCenter.default.addObserver(
      forName: UIScene.didActivateNotification, object: nil, queue: .main
    ) { [weak self] _ in self?.apply() }
  }

  func show() {
    wanted = true
    apply()
  }

  /** L'appel continue : la barre d'appel de l'app ramene ici. */
  private func minimize() {
    wanted = false
    apply()
  }

  /** Suit l'appel : s'ouvre quand on repond ici, se ferme avec lui. */
  func refresh() {
    let snapshot = manager.snapshot
    if snapshot.phase == .idle {
      // L'ecran garde sa derniere image pendant qu'il s'efface.
      wanted = false
      return apply()
    }
    let answered = model.snapshot.phase == .incoming && snapshot.phase == .connecting
    let choice = snapshot.phase == .ended && snapshot.phoneFallback != nil
    if answered || choice { wanted = true }
    model.config = manager.config
    model.snapshot = snapshot
    apply()
  }

  private func apply() {
    if wanted { present() } else { dismiss() }
  }

  private func present() {
    guard window == nil, let scene = Self.scene else { return }
    let window = UIWindow(windowScene: scene)
    window.windowLevel = UIWindow.Level(rawValue: UIWindow.Level.normal.rawValue + 1)
    window.backgroundColor = manager.config.color(.background)
    window.rootViewController = UIHostingController(rootView: CallScreen(model: model, actions: actions))
    window.accessibilityViewIsModal = true
    window.alpha = 0
    self.window = window

    statusBar = scene.statusBarManager?.statusBarStyle ?? .default
    UIApplication.shared.sendAction(
      #selector(UIResponder.resignFirstResponder), to: nil, from: nil, for: nil
    )
    UIApplication.shared.setStatusBarStyle(.lightContent, animated: true)
    window.isHidden = false
    UIView.animate(withDuration: Self.fade) { window.alpha = 1 }
    UIAccessibility.post(notification: .screenChanged, argument: window)
  }

  private func dismiss() {
    guard let window else { return }
    self.window = nil
    UIApplication.shared.setStatusBarStyle(statusBar, animated: true)
    UIView.animate(withDuration: Self.fade, animations: { window.alpha = 0 }) { _ in
      window.isHidden = true
      UIAccessibility.post(notification: .screenChanged, argument: nil)
    }
  }

  private var actions: CallActions {
    CallActions(
      answer: { [manager] in manager.answer() },
      hangUp: { [manager] in manager.hangUp() },
      toggleMuted: { [manager] in manager.toggleMuted() },
      nextRoute: { [manager] in manager.nextRoute() },
      minimize: { [weak self] in self?.minimize() },
      close: { [manager] in manager.close() },
      callByPhone: { [weak self] in self?.callByPhone() }
    )
  }

  /** Appel normal, par l'operateur : iOS demande lui-meme de confirmer le numero. */
  private func callByPhone() {
    guard let phone = model.snapshot.phoneFallback,
      let url = URL(string: "tel:" + phone.filter { "+0123456789".contains($0) })
    else { return }
    manager.dismiss()
    // Le temps que l'appel par internet rende le son au telephone.
    DispatchQueue.main.asyncAfter(deadline: .now() + 0.4) { UIApplication.shared.open(url) }
  }

  private static var scene: UIWindowScene? {
    let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
    return scenes.first { $0.activationState == .foregroundActive }
      ?? scenes.first { $0.activationState == .foregroundInactive }
  }
}

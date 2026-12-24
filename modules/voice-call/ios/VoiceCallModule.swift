import ExpoModulesCore

/**
 Pont entre l'app (JavaScript) et l'appel. L'app cree l'appel aupres du serveur et confie le
 reste ici : l'appel vit dans `CallManager`, meme quand le JavaScript ne tourne pas.
 */
public class VoiceCallModule: Module {
  private let id = UUID()

  public func definition() -> ModuleDefinition {
    Name("VoiceCall")

    Events("onCallState", "onPushToken")

    OnCreate { [weak self] in self?.listen() }

    OnDestroy { [id] in
      DispatchQueue.main.async { CallManager.shared.forget(id) }
    }

    AsyncFunction("configure") { (config: CallConfigRecord) -> Void in
      CallManager.shared.configure(CallConfig(config))
    }
    .runOnQueue(.main)

    // Vide au premier lancement : iOS donne l'adresse un peu plus tard (`onPushToken`).
    AsyncFunction("getPushToken") { () -> String? in
      CallManager.shared.push.token
    }
    .runOnQueue(.main)

    Function("getState") { () -> [String: Any] in
      CallManager.shared.current.toMap()
    }

    Function("isBusy") { () -> Bool in
      CallManager.shared.isBusy
    }

    AsyncFunction("startOutgoing") { (credentials: [String: Any]) -> Bool in
      guard let call = CallCredentials(credentials) else { return false }
      return CallManager.shared.startOutgoing(call)
    }
    .runOnQueue(.main)

    // Sur iPhone, seule la push VoIP fait sonner : le systeme l'affiche toujours.
    AsyncFunction("receiveIncoming") { (_: [String: Any]) -> Void in }

    AsyncFunction("updateState") { (text: String) -> Void in
      guard let state = ServerCallState(text: text) else { return }
      CallManager.shared.updateState(state)
    }
    .runOnQueue(.main)

    AsyncFunction("showCallScreen") { () -> Void in
      CallManager.shared.showScreen()
    }
    .runOnQueue(.main)

    // Reglage propre a Android : ici l'appel s'affiche toujours en plein ecran.
    Function("canUseFullScreen") { () -> Bool in true }

    AsyncFunction("openFullScreenSettings") { () -> Void in }
  }

  private func listen() {
    let listener = CallListener(
      onState: { [weak self] snapshot in self?.sendEvent("onCallState", snapshot.toMap()) },
      onToken: { [weak self] token in self?.sendEvent("onPushToken", ["token": token]) }
    )
    DispatchQueue.main.async { [id] in CallManager.shared.listen(id, listener) }
  }
}

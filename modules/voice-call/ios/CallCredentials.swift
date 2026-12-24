import Foundation

/**
 Un appel tel que le serveur le decrit : reponse de `POST /call`, ou push VoIP. Meme
 contenu dans les deux cas, tout est du texte.
 ⚠️ `token` et `secret` ne vont ni dans un journal, ni vers le JavaScript.
 */
struct CallCredentials: Equatable, CustomStringConvertible {
  let callId: String
  /** Le meme identifiant, pour CallKit : le serveur ne cree que des UUID. */
  let uuid: UUID
  /** Compte pour qui l'appel est destine sur ce telephone. */
  let userId: String
  let orderId: String
  let orderLabel: String
  let isCaller: Bool

  let peerName: String
  let peerIsDriver: Bool
  /** Numero de l'autre, connu de l'emetteur seulement : l'appel par l'operateur. */
  let peerPhone: String

  let appId: String
  let channel: String
  let token: String
  let uid: UInt
  let secret: String

  let ringSeconds: Int
  let maxSeconds: Int
  /** Sans signal de l'autre telephone apres ce delai, l'operateur est propose. 0 = jamais. */
  let phoneFallbackSeconds: Int
  /** Un seul telephone sonne pour ce compte : il entre dans l'appel sans attendre. */
  let exclusive: Bool

  /** `nil` si ce n'est pas un appel complet : rien ne doit partir a moitie. */
  init?(_ data: [AnyHashable: Any]) {
    func text(_ key: String) -> String {
      let value = (data[key] as? String) ?? (data[key] as? NSNumber)?.stringValue ?? ""
      return value.trimmingCharacters(in: .whitespacesAndNewlines)
    }

    guard text("type") == "call", text("provider") == "agora",
      let uuid = UUID(uuidString: text("callId")),
      let uid = UInt(text("uid")),
      let ringSeconds = Int(text("ringSeconds")),
      let maxSeconds = Int(text("maxSeconds")),
      ["userId", "orderId", "appId", "channel", "token", "secret"].allSatisfy({ !text($0).isEmpty })
    else { return nil }

    self.callId = text("callId")
    self.uuid = uuid
    self.userId = text("userId")
    self.orderId = text("orderId")
    self.orderLabel = text("orderLabel")
    self.isCaller = text("side") == "caller"
    self.peerName = text("peerName")
    self.peerIsDriver = text("peerRole") == "driver"
    self.peerPhone = text("peerPhone")
    self.appId = text("appId")
    self.channel = text("channel")
    self.token = text("token")
    self.uid = uid
    self.secret = text("secret")
    self.ringSeconds = ringSeconds
    self.maxSeconds = maxSeconds
    self.phoneFallbackSeconds = Int(text("phoneFallbackSeconds")) ?? 0
    self.exclusive = text("exclusive") == "1"
  }

  var description: String { "CallCredentials(\(callId))" }
}

/** Etat de l'appel vu du serveur : reponses HTTP du module, socket relaye par l'app. */
struct ServerCallState {
  let callId: String
  let status: String
  let endReason: String?
  let remoteRinging: Bool
  let answeredDeviceId: String?

  init?(_ json: Any?) {
    guard let data = json as? [String: Any],
      let callId = data["callId"] as? String,
      let status = data["status"] as? String
    else { return nil }
    self.callId = callId
    self.status = status
    self.endReason = data["endReason"] as? String
    self.remoteRinging = data["remoteRinging"] as? Bool ?? false
    self.answeredDeviceId = data["answeredDeviceId"] as? String
  }

  init?(text: String) {
    self.init(try? JSONSerialization.jsonObject(with: Data(text.utf8)))
  }
}

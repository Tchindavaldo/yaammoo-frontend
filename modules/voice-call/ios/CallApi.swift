import Foundation

struct CallReply {
  /** 0 = aucune reponse (reseau). */
  var httpCode = 0
  var code: String?
  var state: ServerCallState?

  /** Le serveur a compris la demande, qu'il l'accepte ou non : inutile de la renvoyer. */
  var reached: Bool { (200...499).contains(httpCode) }
  var accepted: Bool { (200...299).contains(httpCode) }
}

/**
 Routes de l'appel (contrat : `yaammoo-backend/architecture/calls.md`). La cle de l'appel
 remplace la connexion au compte : un iPhone reveille par une push n'a pas de session.
 Les reponses arrivent sur le fil principal.
 */
final class CallApi {
  private static let session: URLSession = {
    let configuration = URLSessionConfiguration.ephemeral
    configuration.timeoutIntervalForRequest = 8
    configuration.timeoutIntervalForResource = 8
    configuration.waitsForConnectivity = false
    return URLSession(configuration: configuration, delegate: nil, delegateQueue: .main)
  }()

  /** Attentes entre deux essais de fin d'appel (s) : l'autre telephone doit l'apprendre. */
  private static let endRetries: [TimeInterval] = [1, 2, 4, 8]

  private let call: CallCredentials
  private let config: CallConfig

  init(_ call: CallCredentials, _ config: CallConfig) {
    self.call = call
    self.config = config
  }

  func sync(_ phase: String, _ done: @escaping (CallReply) -> Void) {
    post("sync", ["phase": phase], done)
  }

  func accept(_ done: @escaping (CallReply) -> Void) {
    post("accept", [:], done)
  }

  func end(_ reason: String, _ done: @escaping () -> Void) {
    end(reason, attempt: 0, done)
  }

  private func end(_ reason: String, attempt: Int, _ done: @escaping () -> Void) {
    post("end", ["reason": reason]) { reply in
      guard !reply.reached, attempt < Self.endRetries.count else { return done() }
      DispatchQueue.main.asyncAfter(deadline: .now() + Self.endRetries[attempt]) {
        self.end(reason, attempt: attempt + 1, done)
      }
    }
  }

  private func post(_ route: String, _ fields: [String: String], _ done: @escaping (CallReply) -> Void) {
    guard let url = URL(string: "\(config.apiUrl)/call/\(call.callId)/\(route)") else {
      return DispatchQueue.main.async { done(CallReply()) }
    }
    var request = URLRequest(url: url)
    request.httpMethod = "POST"
    request.setValue("application/json", forHTTPHeaderField: "content-type")
    request.setValue("application/json", forHTTPHeaderField: "accept")
    request.setValue(call.secret, forHTTPHeaderField: "x-call-secret")
    request.setValue(config.appVersion, forHTTPHeaderField: "x-app-version")
    request.setValue("ios", forHTTPHeaderField: "x-platform")
    request.httpBody = try? JSONSerialization.data(
      withJSONObject: fields.merging(["deviceId": config.deviceId]) { current, _ in current }
    )

    Self.session.dataTask(with: request) { data, response, _ in
      let body = data.flatMap { try? JSONSerialization.jsonObject(with: $0) } as? [String: Any]
      done(
        CallReply(
          httpCode: (response as? HTTPURLResponse)?.statusCode ?? 0,
          code: body?["code"] as? String,
          state: ServerCallState(body?["data"])
        )
      )
    }.resume()
  }
}

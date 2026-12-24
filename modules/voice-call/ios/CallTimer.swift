import Foundation

/** Minuterie du fil principal ; la relancer annule la precedente. */
final class CallTimer {
  private var pending: DispatchWorkItem?

  var isRunning: Bool { pending != nil }

  func start(after seconds: TimeInterval, _ action: @escaping () -> Void) {
    cancel()
    let work = DispatchWorkItem { [weak self] in
      self?.pending = nil
      action()
    }
    pending = work
    DispatchQueue.main.asyncAfter(deadline: .now() + seconds, execute: work)
  }

  func cancel() {
    pending?.cancel()
    pending = nil
  }
}

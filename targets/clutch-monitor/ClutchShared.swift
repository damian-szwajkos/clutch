// Shared by the app module and the Screen Time extensions.
// KEEP IN SYNC: targets/clutch-monitor/ClutchShared.swift and
// targets/clutch-shield/ClutchShared.swift are copies of this file
// (a test in src/content checks that they match).
import Foundation
import ManagedSettings

enum ClutchShared {
  /// Must match ios.entitlements["com.apple.security.application-groups"] in app.json.
  static let appGroup = "group.app.clutch.focus"
  static let monitorName = "clutch.session"
  static let storeName = "clutch"

  struct Active: Codable {
    var id: String
    var dragonId: String
    var plannedMinutes: Int
    /// Epoch ms, for display and the database.
    var startedAt: Double
    /// CLOCK_MONOTONIC at start, in ms. Counts during sleep, resets on reboot.
    var startMono: Double
    /// ID of the iPhone the session started on (see currentDeviceId). An
    /// iCloud device backup can carry this state to another iPhone, or to the
    /// same one after a wipe, where the ID differs and startMono means nothing.
    /// Optional so state saved before this field still decodes.
    var deviceId: String?
    var heartbeatElapsedMs: Double
    var blockListId: String
    var blockTitle: String
    var blockBody: String
    var blockButton: String
    var spritePath: String?
    var finishTitle: String
    var finishBody: String

    var plannedMs: Double { Double(plannedMinutes) * 60_000 }
  }

  struct Finished: Codable {
    var id: String
    var dragonId: String
    var plannedMinutes: Int
    var startedAt: Double
    var endsAt: Double
    var endedAt: Double
    var elapsedMs: Double
    var outcome: String
  }

  static var defaults: UserDefaults? { UserDefaults(suiteName: appGroup) }

  static var store: ManagedSettingsStore { ManagedSettingsStore(named: .init(storeName)) }

  static func monotonicMs() -> Double {
    Double(clock_gettime_nsec_np(CLOCK_MONOTONIC)) / 1_000_000
  }

  static func nowMs() -> Double { Date().timeIntervalSince1970 * 1000 }

  /// A random ID kept in a file that is excluded from backups, so a restored
  /// backup never has it and a new one is made. Works in the extensions too
  /// (UIDevice is main-thread only). nil if the file can't be read or written,
  /// for example before the first unlock after a restart.
  static func currentDeviceId() -> String? {
    guard let dir = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: appGroup) else {
      return nil
    }
    var url = dir.appendingPathComponent("device-id")
    if let id = try? String(contentsOf: url, encoding: .utf8), !id.isEmpty { return id }
    do {
      try UUID().uuidString.write(to: url, atomically: true, encoding: .utf8)
      var values = URLResourceValues()
      values.isExcludedFromBackup = true
      try url.setResourceValues(values)
      // Read back: if two processes raced, both use the file that won.
      return try String(contentsOf: url, encoding: .utf8)
    } catch {
      return nil
    }
  }

  /// True if the session started on another iPhone (restored from a backup).
  static func startedElsewhere(_ a: Active) -> Bool {
    guard let started = a.deviceId, let here = currentDeviceId() else { return false }
    return started != here
  }

  // MARK: active

  static func loadActive() -> Active? {
    guard let data = defaults?.data(forKey: "active") else { return nil }
    return try? JSONDecoder().decode(Active.self, from: data)
  }

  static func saveActive(_ a: Active?) {
    if let a = a, let data = try? JSONEncoder().encode(a) {
      defaults?.set(data, forKey: "active")
    } else {
      defaults?.removeObject(forKey: "active")
    }
  }

  /// Monotonic elapsed ms, or nil after a reboot or on another iPhone.
  static func elapsedMs(_ a: Active) -> Double? {
    if startedElsewhere(a) { return nil }
    let now = monotonicMs()
    return now < a.startMono ? nil : now - a.startMono
  }

  static func remainingMs(_ a: Active) -> Double {
    max(0, a.plannedMs - (elapsedMs(a) ?? a.plannedMs))
  }

  /// Bring the stored state up to date. Returns the session if it still runs.
  /// `toleranceMs` lets the monitor extension accept a schedule that fires a little early.
  @discardableResult
  static func reconcile(toleranceMs: Double = 0) -> Active? {
    guard var a = loadActive() else { return nil }
    guard let elapsed = elapsedMs(a) else {
      finish(a, outcome: "interrupted", elapsedMs: a.heartbeatElapsedMs)
      return nil
    }
    if elapsed + toleranceMs >= a.plannedMs {
      finish(a, outcome: "completed", elapsedMs: a.plannedMs)
      return nil
    }
    if elapsed - a.heartbeatElapsedMs >= 60_000 {
      a.heartbeatElapsedMs = elapsed
      saveActive(a)
    }
    return a
  }

  /// Move the active session to the finished queue and lift the shields. Idempotent.
  static func finish(_ a: Active, outcome: String, elapsedMs: Double) {
    guard let current = loadActive(), current.id == a.id else { return }
    var list = loadFinished()
    list.append(Finished(
      id: a.id,
      dragonId: a.dragonId,
      plannedMinutes: a.plannedMinutes,
      startedAt: a.startedAt,
      endsAt: a.startedAt + a.plannedMs,
      endedAt: nowMs(),
      elapsedMs: min(max(0, elapsedMs), a.plannedMs),
      outcome: outcome
    ))
    saveFinished(list)
    saveActive(nil)
    store.clearAllSettings()
  }

  // MARK: finished queue

  static func loadFinished() -> [Finished] {
    guard let data = defaults?.data(forKey: "finished") else { return [] }
    return (try? JSONDecoder().decode([Finished].self, from: data)) ?? []
  }

  static func saveFinished(_ list: [Finished]) {
    if let data = try? JSONEncoder().encode(list) {
      defaults?.set(data, forKey: "finished")
    }
  }

  static func confirmSaved(_ id: String) {
    saveFinished(loadFinished().filter { $0.id != id })
  }
}

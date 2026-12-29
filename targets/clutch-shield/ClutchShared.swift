// Shared by the app module and the Screen Time extensions.
// KEEP IN SYNC: targets/clutch-monitor/ClutchShared.swift and
// targets/clutch-shield/ClutchShared.swift are copies of this file
// (a test in src/content checks that they match).
import FamilyControls
import Foundation
import ManagedSettings

enum ClutchShared {
  /// Must match ios.entitlements["com.apple.security.application-groups"] in app.json.
  static let appGroup = "group.app.clutch.focus"
  /// The test build for a free Apple account (CLUTCH_FREE=1, see app.config.js). It has no
  /// app group, no extensions and no Screen Time, so state stays in the app itself.
  static let isFreeBuild = Bundle.main.object(forInfoDictionaryKey: "ClutchFreeBuild") as? Bool ?? false
  static let monitorName = "clutch.session"
  /// Starts when a pause runs out, to block the apps again.
  static let pauseMonitorName = "clutch.pause"
  /// Shorter than this is not worth a pause.
  static let minPauseMs: Double = 60_000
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
    /// CLOCK_MONOTONIC when the current pause began. The pause fields are
    /// optional so state saved before them still decodes.
    var pausedAtMono: Double?
    /// Pauses already over, in ms.
    var pausedTotalMs: Double?
    /// All pauses of one session together, in ms.
    var pauseLimitMs: Double?
    var blockListId: String
    var blockTitle: String
    var blockBody: String
    var blockButton: String
    var spritePath: String?
    var finishTitle: String
    var finishBody: String
    var resumeTitle: String?
    var resumeBody: String?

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
    /// Optional so a session saved before this field still decodes.
    var pausedMs: Double?
    var outcome: String
  }

  static var defaults: UserDefaults? { isFreeBuild ? .standard : UserDefaults(suiteName: appGroup) }

  /// Files the app and its extensions share.
  static var sharedFolder: URL? {
    if isFreeBuild {
      return try? FileManager.default.url(
        for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true)
    }
    return FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: appGroup)
  }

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
    guard let dir = sharedFolder else { return nil }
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

  /// Monotonic focus time without pauses, or nil after a reboot or on another iPhone.
  static func elapsedMs(_ a: Active) -> Double? {
    if startedElsewhere(a) { return nil }
    let now = monotonicMs()
    if now < a.startMono { return nil }
    return max(0, now - a.startMono - (a.pausedTotalMs ?? 0) - currentPauseMs(a))
  }

  /// Length of the current pause. It never passes the limit, so after that focus time counts again.
  private static func currentPauseMs(_ a: Active) -> Double {
    guard let since = a.pausedAtMono else { return 0 }
    let left = max(0, (a.pauseLimitMs ?? 0) - (a.pausedTotalMs ?? 0))
    return min(max(0, monotonicMs() - since), left)
  }

  /// Pauses so far. After a reboot, a pause that was still going can't be measured and is left out.
  static func pausedMs(_ a: Active) -> Double {
    (a.pausedTotalMs ?? 0) + (elapsedMs(a) == nil ? 0 : currentPauseMs(a))
  }

  /// Pause time this session has left.
  static func pauseLeftMs(_ a: Active) -> Double {
    max(0, (a.pauseLimitMs ?? 0) - (a.pausedTotalMs ?? 0) - currentPauseMs(a))
  }

  static func isPaused(_ a: Active) -> Bool { a.pausedAtMono != nil && pauseLeftMs(a) > 0 }

  static func withoutPause(_ a: Active) -> Active {
    var b = a
    b.pausedTotalMs = (a.pausedTotalMs ?? 0) + currentPauseMs(a)
    b.pausedAtMono = nil
    return b
  }

  /// Time on the clock until the session ends: a running pause is used up first.
  static func untilEndMs(_ a: Active) -> Double {
    remainingMs(a) + (isPaused(a) ? pauseLeftMs(a) : 0)
  }

  static func remainingMs(_ a: Active) -> Double {
    max(0, a.plannedMs - (elapsedMs(a) ?? a.plannedMs))
  }

  /// Bring the stored state up to date. Returns the session if it still runs.
  /// `toleranceMs` lets the monitor extension accept a schedule that fires a little early,
  /// `pauseToleranceMs` does the same for the end of a pause.
  @discardableResult
  static func reconcile(toleranceMs: Double = 0, pauseToleranceMs: Double = 0) -> Active? {
    guard var a = loadActive() else { return nil }
    guard let elapsed = elapsedMs(a) else {
      finish(a, outcome: "interrupted", elapsedMs: a.heartbeatElapsedMs)
      return nil
    }
    if elapsed + (isPaused(a) ? 0 : toleranceMs) >= a.plannedMs {
      finish(a, outcome: "completed", elapsedMs: a.plannedMs)
      return nil
    }
    if a.pausedAtMono != nil, pauseLeftMs(a) <= pauseToleranceMs {
      // The pause ran out: the session goes on by itself.
      a = withoutPause(a)
      saveActive(a)
      applyShields(blockListId: a.blockListId)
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
      pausedMs: pausedMs(a),
      outcome: outcome
    ))
    saveFinished(list)
    saveActive(nil)
    liftShields()
  }

  // MARK: blocking

  static func selectionKey(_ id: String) -> String { "selection.\(id)" }

  static func loadSelection(_ id: String) -> FamilyActivitySelection? {
    guard let data = defaults?.data(forKey: selectionKey(id)) else { return nil }
    return try? PropertyListDecoder().decode(FamilyActivitySelection.self, from: data)
  }

  static func liftShields() {
    if !isFreeBuild { store.clearAllSettings() }
  }

  static func applyShields(blockListId: String) {
    if isFreeBuild { return }
    let store = ClutchShared.store
    store.clearAllSettings()
    guard let s = loadSelection(blockListId) else { return }
    store.shield.applications = s.applicationTokens.isEmpty ? nil : s.applicationTokens
    store.shield.applicationCategories = s.categoryTokens.isEmpty ? nil : .specific(s.categoryTokens)
    store.shield.webDomains = s.webDomainTokens.isEmpty ? nil : s.webDomainTokens
    store.shield.webDomainCategories = s.categoryTokens.isEmpty ? nil : .specific(s.categoryTokens)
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

import CoreNFC
import DeviceActivity
import ExpoModulesCore
import FamilyControls
import ManagedSettings
import SwiftUI
import UIKit
import UserNotifications

struct SessionRecord: Record {
  @Field var id: String = ""
  @Field var dragonId: String = ""
  @Field var plannedMinutes: Int = 25
  @Field var startedAt: Double = 0
  @Field var endsAt: Double = 0
}

struct BlockScreenRecord: Record {
  @Field var title: String = ""
  @Field var body: String = ""
  @Field var button: String = "Back to work"
  @Field var spriteUri: String? = nil
}

struct NoticeRecord: Record {
  @Field var title: String = ""
  @Field var body: String = ""
}

struct StartRequestRecord: Record {
  @Field var session: SessionRecord = SessionRecord()
  @Field var blockListId: String = "default"
  @Field var blockedPackages: [String] = []
  @Field var blockScreen: BlockScreenRecord = BlockScreenRecord()
  @Field var runningNotice: NoticeRecord = NoticeRecord()
  @Field var finishNotice: NoticeRecord = NoticeRecord()
  @Field var resumeNotice: NoticeRecord = NoticeRecord()
  @Field var pauseLimitMs: Double = 0
}

final class AlreadyRunningException: Exception {
  override var reason: String { "A session is already running" }
}

/// iOS side of clutch-native. Blocking uses Screen Time (FamilyControls +
/// ManagedSettings). A DeviceActivity schedule lets the monitor extension end
/// the session on time while Clutch is closed.
public class ClutchNativeModule: Module {
  private static let finishNotificationId = "clutch.finish"
  private static let pauseNotificationId = "clutch.pause"

  public func definition() -> ModuleDefinition {
    Name("ClutchNative")

    Events("onEggTapped", "onSessionFinished")

    Function("hello") {
      "Clutch native is here (iOS \(UIDevice.current.systemVersion))"
    }

    Function("isFreeBuild") { ClutchShared.isFreeBuild }

    // MARK: permissions

    AsyncFunction("getPermissions") { () async -> [String: Any] in
      let settings = await UNUserNotificationCenter.current().notificationSettings()
      let nfc = !ClutchShared.isFreeBuild && NFCNDEFReaderSession.readingAvailable
      return [
        "platform": "ios",
        "nfcAvailable": nfc,
        "nfcOn": nfc,
        "tagLaunch": true,
        "usageAccess": true,
        "overlay": true,
        "screenTime": !ClutchShared.isFreeBuild && AuthorizationCenter.shared.authorizationStatus == .approved,
        "notifications": settings.authorizationStatus == .authorized
          || settings.authorizationStatus == .provisional,
      ]
    }

    Function("openPermissionSettings") { (_: String) in
      DispatchQueue.main.async {
        if let url = URL(string: UIApplication.openSettingsURLString) {
          UIApplication.shared.open(url)
        }
      }
    }

    AsyncFunction("requestPermission") { (which: String) async -> Bool in
      switch which {
      case "screenTime":
        if ClutchShared.isFreeBuild { return false }
        do {
          try await AuthorizationCenter.shared.requestAuthorization(for: .individual)
        } catch {
          return false
        }
        return AuthorizationCenter.shared.authorizationStatus == .approved
      case "notifications":
        return (try? await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound])) ?? false
      default:
        return true
      }
    }

    // MARK: apps

    AsyncFunction("listLaunchableApps") { () -> [[String: String]] in
      // iOS never exposes the app list; the Screen Time picker is used instead.
      []
    }

    AsyncFunction("pickApps") { (blockListId: String, promise: Promise) in
      guard !ClutchShared.isFreeBuild, let presenter = self.appContext?.utilities?.currentViewController() else {
        promise.resolve(Self.pickedCount(blockListId))
        return
      }
      let initial = ClutchShared.loadSelection(blockListId) ?? FamilyActivitySelection()
      var host: UIViewController?
      let view = AppPickerView(selection: initial) { result in
        if let result = result {
          Self.saveSelection(result, for: blockListId)
        }
        host?.dismiss(animated: true)
        promise.resolve(Self.pickedCount(blockListId))
      }
      let controller = UIHostingController(rootView: view)
      host = controller
      presenter.present(controller, animated: true)
    }.runOnQueue(.main)

    Function("pickedCount") { (blockListId: String) -> Int in
      Self.pickedCount(blockListId)
    }

    // MARK: eggs

    Function("takePendingEgg") { () -> String? in
      // On iOS the app reads eggs itself (Core NFC) or through a Shortcuts link.
      nil
    }

    // MARK: sessions

    AsyncFunction("startSession") { (request: StartRequestRecord) in
      if let current = ClutchShared.reconcile(), current.id != request.session.id {
        throw AlreadyRunningException()
      }
      let s = request.session
      let active = ClutchShared.Active(
        id: s.id,
        dragonId: s.dragonId,
        plannedMinutes: s.plannedMinutes,
        startedAt: s.startedAt,
        startMono: ClutchShared.monotonicMs(),
        deviceId: ClutchShared.currentDeviceId(),
        heartbeatElapsedMs: 0,
        pausedAtMono: nil,
        pausedTotalMs: 0,
        pauseLimitMs: request.pauseLimitMs,
        blockListId: request.blockListId,
        blockTitle: request.blockScreen.title,
        blockBody: request.blockScreen.body,
        blockButton: request.blockScreen.button,
        spritePath: Self.copySpriteToGroup(request.blockScreen.spriteUri),
        finishTitle: request.finishNotice.title,
        finishBody: request.finishNotice.body,
        resumeTitle: request.resumeNotice.title,
        resumeBody: request.resumeNotice.body
      )
      ClutchShared.saveActive(active)
      ClutchShared.applyShields(blockListId: request.blockListId)
      Self.schedule(active)
    }

    AsyncFunction("pauseSession") { () -> Bool in
      guard var a = ClutchShared.reconcile(), a.pausedAtMono == nil,
        ClutchShared.pauseLeftMs(a) >= ClutchShared.minPauseMs
      else { return false }
      a.pausedAtMono = ClutchShared.monotonicMs()
      ClutchShared.saveActive(a)
      ClutchShared.liftShields()
      Self.schedule(a)
      return true
    }

    AsyncFunction("resumeSession") { () -> Bool in
      guard let paused = ClutchShared.reconcile(), paused.pausedAtMono != nil else { return false }
      let a = ClutchShared.withoutPause(paused)
      ClutchShared.saveActive(a)
      ClutchShared.applyShields(blockListId: a.blockListId)
      Self.schedule(a)
      return true
    }

    AsyncFunction("endSessionEarly") {
      guard let a = ClutchShared.loadActive() else { return }
      ClutchShared.finish(a, outcome: "ended_early", elapsedMs: ClutchShared.elapsedMs(a) ?? a.heartbeatElapsedMs)
      Self.stopMonitoring()
      Self.cancelNotifications()
      self.sendEvent("onSessionFinished", ["id": a.id])
    }

    Function("getActiveSession") { () -> [String: Any]? in
      guard let a = ClutchShared.reconcile() else {
        Self.stopMonitoring()
        return nil
      }
      let pauseLeft = ClutchShared.pauseLeftMs(a)
      var result: [String: Any] = [
        "id": a.id,
        "dragonId": a.dragonId,
        "plannedMinutes": a.plannedMinutes,
        "startedAt": a.startedAt,
        "endsAt": ClutchShared.nowMs() + ClutchShared.untilEndMs(a),
        "pausedUntil": NSNull(),
        "pauseLeftMs": pauseLeft,
      ]
      if ClutchShared.isPaused(a) { result["pausedUntil"] = ClutchShared.nowMs() + pauseLeft }
      return result
    }

    Function("takeFinishedSessions") { () -> [[String: Any]] in
      ClutchShared.reconcile()
      return ClutchShared.loadFinished().map {
        [
          "id": $0.id,
          "dragonId": $0.dragonId,
          "plannedMinutes": $0.plannedMinutes,
          "startedAt": $0.startedAt,
          "endsAt": $0.endsAt,
          "endedAt": $0.endedAt,
          "elapsedMs": $0.elapsedMs,
          "pausedMs": $0.pausedMs ?? 0,
          "outcome": $0.outcome,
        ]
      }
    }

    Function("confirmSaved") { (id: String) in
      ClutchShared.confirmSaved(id)
    }

    Function("debugFinish") { (outcome: String) in
      #if DEBUG
      guard let a = ClutchShared.loadActive() else { return }
      let elapsed = outcome == "completed" ? a.plannedMs : (ClutchShared.elapsedMs(a) ?? a.heartbeatElapsedMs)
      ClutchShared.finish(a, outcome: outcome, elapsedMs: elapsed)
      Self.stopMonitoring()
      Self.cancelNotifications()
      self.sendEvent("onSessionFinished", ["id": a.id])
      #endif
    }

    Function("debugSkip") { (ms: Double, reschedule: Bool) in
      #if DEBUG
      guard var a = ClutchShared.loadActive(), ClutchShared.elapsedMs(a) != nil else { return }
      // As if `by` had passed, for the session and for a running pause.
      let by = max(0, min(ms, ClutchShared.untilEndMs(a) - 1000))
      a.startMono -= by
      a.pausedAtMono = a.pausedAtMono.map { $0 - by }
      ClutchShared.saveActive(a)
      if reschedule { Self.schedule(a) } else { Self.scheduleNotifications(a) }
      #endif
    }

    // Lift shields if the session ended while the app was away and the
    // extension didn't run (e.g. the schedule could not be registered).
    OnAppEntersForeground {
      if ClutchShared.reconcile() == nil {
        ClutchShared.liftShields()
      }
    }
  }

  // MARK: helpers

  static func saveSelection(_ selection: FamilyActivitySelection, for id: String) {
    if let data = try? PropertyListEncoder().encode(selection) {
      ClutchShared.defaults?.set(data, forKey: ClutchShared.selectionKey(id))
    }
  }

  static func pickedCount(_ id: String) -> Int {
    guard let s = ClutchShared.loadSelection(id) else { return 0 }
    return s.applicationTokens.count + s.categoryTokens.count + s.webDomainTokens.count
  }

  /// Plan everything that happens while Clutch is closed: the end of the
  /// session, the end of a pause, and their notifications.
  static func schedule(_ a: ClutchShared.Active) {
    monitor(ClutchShared.monitorName, inMs: ClutchShared.untilEndMs(a))
    if ClutchShared.isPaused(a) {
      monitor(ClutchShared.pauseMonitorName, inMs: ClutchShared.pauseLeftMs(a))
    } else {
      stopMonitoring([ClutchShared.pauseMonitorName])
    }
    scheduleNotifications(a)
  }

  /// Wake the monitor extension after `inMs`. Screen Time needs an interval of
  /// at least 15 minutes, so for less the interval starts at that moment
  /// instead of ending then. The extension treats both the same.
  static func monitor(_ activity: String, inMs: Double) {
    if ClutchShared.isFreeBuild { return }
    let center = DeviceActivityCenter()
    let name = DeviceActivityName(activity)
    center.stopMonitoring([name])
    let minimum: TimeInterval = 15 * 60
    let now = Date()
    let moment = now.addingTimeInterval(inMs / 1000)
    let endsThen = inMs / 1000 >= minimum
    let start = endsThen ? now : moment
    let end = endsThen ? moment : moment.addingTimeInterval(minimum + 60)
    let parts: Set<Calendar.Component> = [.year, .month, .day, .hour, .minute, .second]
    let calendar = Calendar.current
    let schedule = DeviceActivitySchedule(
      intervalStart: calendar.dateComponents(parts, from: start),
      intervalEnd: calendar.dateComponents(parts, from: end),
      repeats: false
    )
    do {
      try center.startMonitoring(name, during: schedule)
    } catch {
      // The app still catches up when it is next opened.
      NSLog("Clutch: could not start the Screen Time schedule: \(error)")
    }
  }

  static func stopMonitoring(_ names: [String] = [ClutchShared.monitorName, ClutchShared.pauseMonitorName]) {
    if ClutchShared.isFreeBuild { return }
    DeviceActivityCenter().stopMonitoring(names.map { DeviceActivityName($0) })
  }

  static func scheduleNotifications(_ a: ClutchShared.Active) {
    notify(finishNotificationId, title: a.finishTitle, body: a.finishBody, inMs: ClutchShared.untilEndMs(a))
    if ClutchShared.isPaused(a), let title = a.resumeTitle, let body = a.resumeBody {
      notify(pauseNotificationId, title: title, body: body, inMs: ClutchShared.pauseLeftMs(a))
    } else {
      UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: [pauseNotificationId])
    }
  }

  private static func notify(_ id: String, title: String, body: String, inMs: Double) {
    let content = UNMutableNotificationContent()
    content.title = title
    content.body = body
    content.sound = .default
    let trigger = UNTimeIntervalNotificationTrigger(timeInterval: max(1, inMs / 1000), repeats: false)
    UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: id, content: content, trigger: trigger))
  }

  static func cancelNotifications() {
    UNUserNotificationCenter.current().removePendingNotificationRequests(
      withIdentifiers: [finishNotificationId, pauseNotificationId]
    )
  }

  /// The shield extension can't read the app's files: copy the sprite into the app group.
  static func copySpriteToGroup(_ uri: String?) -> String? {
    guard
      let uri = uri,
      let source = URL(string: uri),
      source.isFileURL,
      let container = ClutchShared.sharedFolder
    else { return nil }
    let target = container.appendingPathComponent("shield-sprite.png")
    try? FileManager.default.removeItem(at: target)
    do {
      try FileManager.default.copyItem(at: source, to: target)
      return target.path
    } catch {
      return nil
    }
  }
}

/// The Screen Time app picker in a sheet with Cancel and Done.
struct AppPickerView: View {
  @State var selection: FamilyActivitySelection
  let onDone: (FamilyActivitySelection?) -> Void

  var body: some View {
    NavigationStack {
      FamilyActivityPicker(selection: $selection)
        .navigationTitle("Apps to block")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
          ToolbarItem(placement: .cancellationAction) {
            Button("Cancel") { onDone(nil) }
          }
          ToolbarItem(placement: .confirmationAction) {
            Button("Done") { onDone(selection) }
          }
        }
    }
  }
}

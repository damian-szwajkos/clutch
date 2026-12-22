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
}

final class AlreadyRunningException: Exception {
  override var reason: String { "A session is already running" }
}

/// iOS side of clutch-native. Blocking uses Screen Time (FamilyControls +
/// ManagedSettings). A DeviceActivity schedule lets the monitor extension end
/// the session on time while Clutch is closed.
public class ClutchNativeModule: Module {
  private static let finishNotificationId = "clutch.finish"

  public func definition() -> ModuleDefinition {
    Name("ClutchNative")

    Events("onEggTapped", "onSessionFinished")

    Function("hello") {
      "Clutch native is here (iOS \(UIDevice.current.systemVersion))"
    }

    // MARK: permissions

    AsyncFunction("getPermissions") { () async -> [String: Any] in
      let settings = await UNUserNotificationCenter.current().notificationSettings()
      let nfc = NFCNDEFReaderSession.readingAvailable
      return [
        "platform": "ios",
        "nfcAvailable": nfc,
        "nfcOn": nfc,
        "tagLaunch": true,
        "usageAccess": true,
        "overlay": true,
        "screenTime": AuthorizationCenter.shared.authorizationStatus == .approved,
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
      guard let presenter = self.appContext?.utilities?.currentViewController() else {
        promise.resolve(Self.pickedCount(blockListId))
        return
      }
      let initial = Self.loadSelection(blockListId) ?? FamilyActivitySelection()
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
        blockListId: request.blockListId,
        blockTitle: request.blockScreen.title,
        blockBody: request.blockScreen.body,
        blockButton: request.blockScreen.button,
        spritePath: Self.copySpriteToGroup(request.blockScreen.spriteUri),
        finishTitle: request.finishNotice.title,
        finishBody: request.finishNotice.body
      )
      ClutchShared.saveActive(active)
      Self.applyShields(blockListId: request.blockListId)
      Self.startMonitoring(remainingMs: active.plannedMs)
      Self.scheduleFinishNotification(active)
    }

    AsyncFunction("endSessionEarly") {
      guard let a = ClutchShared.loadActive() else { return }
      ClutchShared.finish(a, outcome: "ended_early", elapsedMs: ClutchShared.elapsedMs(a) ?? a.heartbeatElapsedMs)
      Self.stopMonitoring()
      UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: [Self.finishNotificationId])
      self.sendEvent("onSessionFinished", ["id": a.id])
    }

    Function("getActiveSession") { () -> [String: Any]? in
      guard let a = ClutchShared.reconcile() else {
        Self.stopMonitoring()
        return nil
      }
      return [
        "id": a.id,
        "dragonId": a.dragonId,
        "plannedMinutes": a.plannedMinutes,
        "startedAt": a.startedAt,
        "endsAt": ClutchShared.nowMs() + ClutchShared.remainingMs(a),
      ]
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
      UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: [Self.finishNotificationId])
      self.sendEvent("onSessionFinished", ["id": a.id])
      #endif
    }

    Function("debugSkip") { (ms: Double, reschedule: Bool) in
      #if DEBUG
      guard var a = ClutchShared.loadActive(), ClutchShared.elapsedMs(a) != nil else { return }
      a.startMono -= max(0, min(ms, ClutchShared.remainingMs(a) - 1000))
      ClutchShared.saveActive(a)
      Self.scheduleFinishNotification(a)
      if reschedule { Self.startMonitoring(remainingMs: ClutchShared.remainingMs(a)) }
      #endif
    }

    // Lift shields if the session ended while the app was away and the
    // extension didn't run (e.g. the schedule could not be registered).
    OnAppEntersForeground {
      if ClutchShared.reconcile() == nil {
        ClutchShared.store.clearAllSettings()
      }
    }
  }

  // MARK: helpers

  private static func selectionKey(_ id: String) -> String { "selection.\(id)" }

  static func loadSelection(_ id: String) -> FamilyActivitySelection? {
    guard let data = ClutchShared.defaults?.data(forKey: selectionKey(id)) else { return nil }
    return try? PropertyListDecoder().decode(FamilyActivitySelection.self, from: data)
  }

  static func saveSelection(_ selection: FamilyActivitySelection, for id: String) {
    if let data = try? PropertyListEncoder().encode(selection) {
      ClutchShared.defaults?.set(data, forKey: selectionKey(id))
    }
  }

  static func pickedCount(_ id: String) -> Int {
    guard let s = loadSelection(id) else { return 0 }
    return s.applicationTokens.count + s.categoryTokens.count + s.webDomainTokens.count
  }

  static func applyShields(blockListId: String) {
    let store = ClutchShared.store
    store.clearAllSettings()
    guard let s = loadSelection(blockListId) else { return }
    store.shield.applications = s.applicationTokens.isEmpty ? nil : s.applicationTokens
    store.shield.applicationCategories = s.categoryTokens.isEmpty ? nil : .specific(s.categoryTokens)
    store.shield.webDomains = s.webDomainTokens.isEmpty ? nil : s.webDomainTokens
    store.shield.webDomainCategories = s.categoryTokens.isEmpty ? nil : .specific(s.categoryTokens)
  }

  /// The monitor extension's intervalDidEnd ends the session on time.
  /// Screen Time needs at least 15 minutes, which every session length meets.
  /// Only the test panel leaves less: then the schedule starts in the past.
  static func startMonitoring(remainingMs: Double) {
    let center = DeviceActivityCenter()
    let name = DeviceActivityName(ClutchShared.monitorName)
    center.stopMonitoring([name])
    let calendar = Calendar.current
    let now = Date()
    let end = now.addingTimeInterval(remainingMs / 1000)
    let minimum: TimeInterval = 15 * 60
    let start = remainingMs / 1000 >= minimum ? now : end.addingTimeInterval(-minimum - 60)
    let parts: Set<Calendar.Component> = [.year, .month, .day, .hour, .minute, .second]
    let schedule = DeviceActivitySchedule(
      intervalStart: calendar.dateComponents(parts, from: start),
      intervalEnd: calendar.dateComponents(parts, from: end),
      repeats: false
    )
    do {
      try center.startMonitoring(name, during: schedule)
    } catch {
      // The app still ends the session when it is next opened.
      NSLog("Clutch: could not start the Screen Time schedule: \(error)")
    }
  }

  static func stopMonitoring() {
    DeviceActivityCenter().stopMonitoring([DeviceActivityName(ClutchShared.monitorName)])
  }

  static func scheduleFinishNotification(_ a: ClutchShared.Active) {
    let content = UNMutableNotificationContent()
    content.title = a.finishTitle
    content.body = a.finishBody
    content.sound = .default
    let trigger = UNTimeIntervalNotificationTrigger(timeInterval: max(1, ClutchShared.remainingMs(a) / 1000), repeats: false)
    let request = UNNotificationRequest(identifier: finishNotificationId, content: content, trigger: trigger)
    UNUserNotificationCenter.current().add(request)
  }

  /// The shield extension can't read the app's files: copy the sprite into the app group.
  static func copySpriteToGroup(_ uri: String?) -> String? {
    guard
      let uri = uri,
      let source = URL(string: uri),
      source.isFileURL,
      let container = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: ClutchShared.appGroup)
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

import DeviceActivity
import Foundation

/// Runs outside the app. When the session's schedule ends, it moves the
/// session to the finished queue and lifts the shields. The app saves the
/// XP the next time it opens.
class DeviceActivityMonitorExtension: DeviceActivityMonitor {
  override func intervalDidEnd(for activity: DeviceActivityName) {
    super.intervalDidEnd(for: activity)
    guard activity.rawValue == ClutchShared.monitorName else { return }
    // Schedules can fire up to about a minute off. A clock moved forward
    // fires it much earlier: then the session stays on and the app ends it.
    ClutchShared.reconcile(toleranceMs: 60_000)
  }
}

import DeviceActivity
import Foundation

/// Runs outside the app. At the end of a session it moves the session to the
/// finished queue and lifts the shields; the app saves the XP the next time it
/// opens. At the end of a pause it puts the shields back.
class DeviceActivityMonitorExtension: DeviceActivityMonitor {
  // For less than 15 minutes the moment is the start of an interval, else its
  // end (see ClutchNativeModule.monitor). Checking at both is harmless.
  override func intervalDidStart(for activity: DeviceActivityName) {
    super.intervalDidStart(for: activity)
    catchUp(activity)
  }

  override func intervalDidEnd(for activity: DeviceActivityName) {
    super.intervalDidEnd(for: activity)
    catchUp(activity)
  }

  private func catchUp(_ activity: DeviceActivityName) {
    // Schedules can fire up to about a minute off. A clock moved forward
    // fires them much earlier: then nothing changes and the app catches up.
    switch activity.rawValue {
    case ClutchShared.monitorName:
      ClutchShared.reconcile(toleranceMs: 60_000)
    case ClutchShared.pauseMonitorName:
      ClutchShared.reconcile(pauseToleranceMs: 60_000)
    default:
      break
    }
  }
}

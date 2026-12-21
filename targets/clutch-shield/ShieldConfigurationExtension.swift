import ManagedSettings
import ManagedSettingsUI
import UIKit

/// "Toast is sitting on this app". The primary button closes the blocked app.
class ShieldConfigurationExtension: ShieldConfigurationDataSource {
  private let ink = UIColor(red: 0x17 / 255, green: 0x20 / 255, blue: 0x3a / 255, alpha: 1)
  private let tealDark = UIColor(red: 0x0d / 255, green: 0x5a / 255, blue: 0x60 / 255, alpha: 1)
  private let orange = UIColor(red: 0xff / 255, green: 0x7a / 255, blue: 0x1f / 255, alpha: 1)

  override func configuration(shielding application: Application) -> ShieldConfiguration {
    make()
  }

  override func configuration(shielding application: Application, in category: ActivityCategory) -> ShieldConfiguration {
    make()
  }

  override func configuration(shielding webDomain: WebDomain) -> ShieldConfiguration {
    make()
  }

  override func configuration(shielding webDomain: WebDomain, in category: ActivityCategory) -> ShieldConfiguration {
    make()
  }

  private func make() -> ShieldConfiguration {
    let active = ClutchShared.loadActive()
    let minutes = active.map { max(1, Int((ClutchShared.remainingMs($0) / 60_000).rounded(.up))) } ?? 0
    let title = active?.blockTitle ?? "Focus time"
    let body = (active?.blockBody ?? "Back soon.").replacingOccurrences(of: "{minutes}", with: String(minutes))
    let icon = active?.spritePath.flatMap { UIImage(contentsOfFile: $0) }
    return ShieldConfiguration(
      backgroundBlurStyle: nil,
      backgroundColor: tealDark,
      icon: icon,
      title: ShieldConfiguration.Label(text: title, color: .white),
      subtitle: ShieldConfiguration.Label(text: body, color: .white),
      primaryButtonLabel: ShieldConfiguration.Label(text: active?.blockButton ?? "Back to work", color: ink),
      primaryButtonBackgroundColor: orange,
      secondaryButtonLabel: nil
    )
  }
}

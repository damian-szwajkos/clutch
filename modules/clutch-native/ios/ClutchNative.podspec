Pod::Spec.new do |s|
  s.name           = 'ClutchNative'
  s.version        = '1.0.0'
  s.summary        = 'Clutch native layer: egg reading, focus sessions and blocking'
  s.description    = 'iOS side of the clutch-native module. Blocking uses Screen Time (FamilyControls).'
  s.author         = ''
  s.homepage       = 'https://docs.expo.dev/modules/'
  s.platforms      = { :ios => '16.4' }
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.frameworks = 'CoreNFC', 'FamilyControls', 'ManagedSettings', 'DeviceActivity', 'UserNotifications'

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
  }

  s.source_files = "**/*.{h,m,mm,swift,hpp,cpp}"
end

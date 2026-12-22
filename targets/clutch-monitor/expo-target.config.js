/** Ends the focus session on time while Clutch is closed. */
/** @type {import('@bacons/apple-targets/app.plugin').ConfigFunction} */
module.exports = (config) => ({
  type: 'device-activity-monitor',
  name: 'ClutchMonitor',
  deploymentTarget: '16.4',
  frameworks: ['FamilyControls', 'DeviceActivity', 'ManagedSettings'],
  entitlements: {
    'com.apple.developer.family-controls': true,
    'com.apple.security.application-groups': config.ios.entitlements['com.apple.security.application-groups'],
  },
});

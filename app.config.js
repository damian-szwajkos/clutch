/**
 * app.json is the full app. APPLE_TEAM_ID (in .env.local, not in git) signs the app
 * and both extensions with the paid team. With CLUTCH_FREE=1 this makes the iPhone test build
 * for a free Apple account (Personal Team), which can't sign Family Controls or
 * NFC. It leaves out both, the Screen Time extensions and the app group.
 * It has its own bundle id, so the real one stays free for the paid account.
 * Use it through `npm run ios:free:setup` and `npm run ios:free`.
 */
const FULL_ONLY_PLUGINS = ['@bacons/apple-targets', 'react-native-nfc-manager'];

const pluginName = (plugin) => (Array.isArray(plugin) ? plugin[0] : plugin);

module.exports = ({ config }) => {
  if (process.env.CLUTCH_FREE !== '1') {
    const appleTeamId = process.env.APPLE_TEAM_ID;
    return appleTeamId ? { ...config, ios: { ...config.ios, appleTeamId } } : config;
  }
  const { entitlements: _paidOnly, appleTeamId: _paidTeam, ...ios } = config.ios;
  return {
    ...config,
    name: 'Clutch Test',
    ios: {
      ...ios,
      bundleIdentifier: process.env.CLUTCH_FREE_BUNDLE_ID || `${ios.bundleIdentifier}.free`,
      // ClutchShared.swift reads this.
      infoPlist: { ...ios.infoPlist, ClutchFreeBuild: true },
    },
    plugins: config.plugins.filter((p) => !FULL_ONLY_PLUGINS.includes(pluginName(p))),
  };
};

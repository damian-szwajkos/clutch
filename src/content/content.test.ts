import fs from 'node:fs';
import path from 'node:path';
import { STAGE_ORDER } from '@/domain/rules';
import { hasSprite, spriteNames } from './artPack';
import { KINDS } from './dragons';
import { SPRITES } from './sprites.generated';

jest.mock('./sprites.generated', () => {
  const fs = jest.requireActual('node:fs');
  const path = jest.requireActual('node:path');
  const dir = path.join(__dirname, '../../assets/sprites');
  const names = fs.readdirSync(dir).filter((f: string) => f.endsWith('.png')).map((f: string) => f.slice(0, -4));
  return {
    SPRITES: Object.fromEntries(names.map((n: string) => [n, 1])),
    SPRITE_SIZES: Object.fromEntries(names.map((n: string) => [n, { w: 8, h: 8 }])),
  };
});

describe('art pack', () => {
  it('has every sprite each kind needs, for both sexes and every stage', () => {
    const missing: string[] = [];
    for (const kind of KINDS) {
      for (let c = 0; c <= 3; c++) if (!hasSprite(spriteNames.egg(kind.id, c))) missing.push(spriteNames.egg(kind.id, c));
      for (const name of [spriteNames.eggIcon(kind.id), spriteNames.hatching(kind.id)]) {
        if (!hasSprite(name)) missing.push(name);
      }
      for (const stage of STAGE_ORDER) {
        if (stage === 'egg') continue;
        for (const sex of ['m', 'f'] as const) {
          const name = spriteNames.dragon(kind.id, stage, sex);
          if (!hasSprite(name)) missing.push(name);
        }
      }
    }
    for (const name of [spriteNames.sceneNest, spriteNames.sceneNestFront, spriteNames.sceneNestNight, spriteNames.sceneNestNightFront, spriteNames.sceneGround, spriteNames.sceneGroundNight, spriteNames.sceneShadow, spriteNames.sceneFocus]) {
      if (!hasSprite(name)) missing.push(name);
    }
    expect([...new Set(missing)]).toEqual([]);
  });

  it('the registry is not empty', () => {
    expect(Object.keys(SPRITES).length).toBeGreaterThan(10);
  });
});

describe('native files stay in sync', () => {
  const root = path.join(__dirname, '../..');
  const read = (p: string) => fs.readFileSync(path.join(root, p), 'utf8');

  it('the Screen Time extensions use the same ClutchShared.swift as the app module', () => {
    const source = read('modules/clutch-native/ios/ClutchShared.swift');
    expect(read('targets/clutch-monitor/ClutchShared.swift')).toBe(source);
    expect(read('targets/clutch-shield/ClutchShared.swift')).toBe(source);
  });

  it('the Swift app group matches app.json', () => {
    const appJson = JSON.parse(read('app.json'));
    const groups: string[] = appJson.expo.ios.entitlements['com.apple.security.application-groups'];
    const swift = read('modules/clutch-native/ios/ClutchShared.swift');
    const match = swift.match(/static let appGroup = "([^"]+)"/);
    expect(groups).toContain(match?.[1]);
  });

  // Expo's own module is built for iOS 17.0, so a lower app target doesn't compile.
  it('the app, the native module and both extensions use the same iOS version', () => {
    const plugins: (string | [string, { ios?: { deploymentTarget?: string } }])[] = JSON.parse(read('app.json')).expo.plugins;
    const build = plugins.find((p) => Array.isArray(p) && p[0] === 'expo-build-properties')!;
    const version = (build[1] as { ios: { deploymentTarget: string } }).ios.deploymentTarget;
    expect(Number(version)).toBeGreaterThanOrEqual(17);
    expect(read('modules/clutch-native/ios/ClutchNative.podspec')).toContain(`:ios => '${version}'`);
    for (const target of ['clutch-monitor', 'clutch-shield']) {
      expect(read(`targets/${target}/expo-target.config.js`)).toContain(`deploymentTarget: '${version}'`);
    }
  });

  it('the tag MIME type matches the Android manifest and NFC entry activity', () => {
    const manifest = read('modules/clutch-native/android/src/main/AndroidManifest.xml');
    const kotlin = read('modules/clutch-native/android/src/main/java/app/clutch/focus/clutchnative/NfcEntryActivity.kt');
    expect(manifest).toContain('android:mimeType="application/vnd.clutch.egg"');
    expect(kotlin).toContain('"application/vnd.clutch.egg"');
  });
});

describe('Android setup stays in sync', () => {
  const root = path.resolve(__dirname, '../..');
  const read = (p: string) => fs.readFileSync(path.join(root, p), 'utf8');

  it('autolinking names a Kotlin class that exists', () => {
    const config = JSON.parse(read('modules/clutch-native/expo-module.config.json'));
    for (const cls of config.android.modules as string[]) {
      const file = path.join('modules/clutch-native/android/src/main/java', ...cls.split('.')) + '.kt';
      expect(fs.existsSync(path.join(root, file))).toBe(true);
      expect(read(file)).toContain(`package ${cls.slice(0, cls.lastIndexOf('.'))}`);
    }
  });

  it('system backup rules cover the database where expo-sqlite keeps it', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const rules = require('../../modules/clutch-native/plugin/withBackupRules.js');
    const client = read('src/db/client.ts');
    const sqlite = read('node_modules/expo-sqlite/android/src/main/java/expo/modules/sqlite/SQLiteModule.kt');
    expect(client).toContain(`DB_NAME = '${rules.DB_NAME}'`);
    expect(sqlite).toContain(`filesDir.canonicalPath + File.separator + "${rules.DB_DIR}"`);
    for (const xml of Object.values(rules.FILES) as string[]) {
      expect(xml).toContain(`<include domain="file" path="${rules.DB_DIR}/" />`);
      expect(xml).not.toContain('sharedpref');
    }
    expect(rules.FILES.clutch_data_extraction_rules).toContain('<cloud-backup>');
    expect(rules.FILES.clutch_data_extraction_rules).toContain('<device-transfer>');
    expect(read('app.json')).toContain('./modules/clutch-native/plugin/withBackupRules.js');
  });
});

describe('iPhone build for a free Apple account', () => {
  const root = path.resolve(__dirname, '../..');
  const { expo } = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8'));
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const build = () => require('../../app.config.js')({ config: structuredClone(expo) });
  const names = (plugins: (string | [string, unknown])[]) => plugins.map((p) => (Array.isArray(p) ? p[0] : p));

  afterEach(() => {
    delete process.env.CLUTCH_FREE;
    delete process.env.APPLE_TEAM_ID;
  });

  it('is the full app from app.json unless asked', () => {
    delete process.env.CLUTCH_FREE;
    delete process.env.APPLE_TEAM_ID;
    expect(build()).toEqual(expo);
  });

  it('signs the full app with the paid team, never the free one', () => {
    process.env.APPLE_TEAM_ID = 'ABCDE12345';
    expect(build().ios).toEqual({ ...expo.ios, appleTeamId: 'ABCDE12345' });
    process.env.CLUTCH_FREE = '1';
    expect(build().ios.appleTeamId).toBeUndefined();
  });

  it('leaves out everything a Personal Team can\'t sign, and tells the Swift side', () => {
    process.env.CLUTCH_FREE = '1';
    const free = build();
    expect(free.ios.entitlements).toBeUndefined();
    expect(free.ios.infoPlist.ClutchFreeBuild).toBe(true);
    expect(free.ios.bundleIdentifier).not.toBe(expo.ios.bundleIdentifier);
    expect(free.scheme).toBe(expo.scheme);
    expect(names(free.plugins)).toEqual(
      names(expo.plugins).filter((p) => p !== '@bacons/apple-targets' && p !== 'react-native-nfc-manager'),
    );
    const swift = fs.readFileSync(path.join(root, 'modules/clutch-native/ios/ClutchShared.swift'), 'utf8');
    expect(swift).toContain('forInfoDictionaryKey: "ClutchFreeBuild"');
  });
});

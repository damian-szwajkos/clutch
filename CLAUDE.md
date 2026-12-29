# Clutch

Android app. An NFC egg starts a focus session, the session blocks
chosen apps, and focus minutes hatch and raise a dragon.
Full brief: docs/clutch-brief.pdf. Art and screens: docs/assets/.

## Stack
Expo SDK 58, React Native 0.88, TypeScript (strict), expo-router,
expo-sqlite. Native Android code is Kotlin, in modules/clutch-native.
Expo Go cannot run this app. Always use a development build.

## Commands
- npm run ios:setup               make the Xcode project, then Run in Xcode
- npx expo run:android --device   build and install on the phone
- npx expo start --dev-client     start the bundler
- npm test                        unit tests
- npx tsc --noEmit                type check

## Rules
- iOS first. The owner develops on a Mac. Build, check and document
  iPhone before Android, and list iPhone steps first.
- Work on one milestone at a time. Stop when its checks pass.
- src/domain is pure TypeScript: no React, no database, no native.
  Every rule about XP, levels and session state lives there, tested.
- Never store level or stage. Work them out from xp.
- The native service owns the running session. JS only displays it.
- Award XP once per session id, in one transaction with the session.
- Never block the dialer, messages, settings, the launcher or Clutch.
- Nothing leaves the phone: no accounts, analytics or network calls.
- Do not build anything in docs/ideas.md or "Not in version 1".
- If a change would block an idea in docs/ideas.md, tell me first.
- Add new ideas I mention to docs/ideas.md.
- Do not edit android/ by hand. It is generated. Native changes go in
  modules/clutch-native or app.json.
- Check current docs before using an Android or Expo API.

## Before saying a milestone is done
Run npm test and the type check. Then list what only I can check on
the phone (NFC, blocking, locked screen), step by step.

## iOS (added on request after the brief, 21 December 2026)
The owner asked for an iPhone version beside Android. The brief lists
"iPhone version" under "Not in version 1"; that line no longer applies
to the iOS work below. Everything else in the brief still holds.
- Same clutch-native API on both platforms. Swift lives in
  modules/clutch-native/ios. Screen Time extensions live in targets/
  (@bacons/apple-targets): clutch-monitor ends a session on time,
  clutch-shield draws the block screen.
- targets/*/ClutchShared.swift are copies of
  modules/clutch-native/ios/ClutchShared.swift. Edit the module copy,
  then copy it over. A test checks that they match.
- iOS reads eggs with Core NFC when the user presses "Scan the egg".
  Tap-and-go uses a Shortcuts NFC automation that opens
  clutch://tap?egg=...&key=... (the key stops browser links).
- Blocking uses FamilyControls (.individual). Development builds work
  without Apple's approval; TestFlight and the App Store need the
  Family Controls (Distribution) entitlement for the app and for
  both extensions. Ask early.
- Do not edit ios/ by hand. It is generated, like android/.
- The owner has the paid account since 27 December 2026 and Xcode 27.3. Full build: APPLE_TEAM_ID in
  .env.local, `npm run ios:setup`, then Run in Xcode (ios/Clutch.xcworkspace). The first build must
  not use `expo run:ios`: with a team set it creates no signing profiles. See README.

## Free Apple account (23 December 2026)
- From before the paid account, kept as an option. `npm run ios:free`
  makes "Clutch Test"; app.config.js takes Family Controls, NFC, the extensions and the app
  group out of app.json. app.json is always the full app.
- Swift asks ClutchShared.isFreeBuild, JS asks ClutchNative.isFreeBuild(). Every new use of
  Screen Time or NFC needs that check, and a way to try the feature from the test panel.
- Before adding an iOS capability, check that a Personal Team can sign it, or leave it out there.

## Pause (added on request after the brief, 22 December 2026)
- Pausing, continuing and ending early need the egg that runs the session.
- 10 minutes of pause per session in total (PAUSE_LIMIT_MS in
  src/domain/rules.ts). Then the native side goes on and blocks again.
- Pause time gives no XP and moves the end of the session.

## Statistics and accounts (22 December 2026)
- The owner asked for statistics (Stats tab). They are worked out from the
  sessions in src/domain/stats.ts and never stored.
- Accounts come later. For now everything stays on the phone, so "Nothing
  leaves the phone" still holds. src/domain/sync.ts lists the only fields a
  server may get one day. Never add blocked apps to it.

## Art packs
- npm run assets [-- folder]   copy sprites and regenerate
  src/content/sprites.generated.ts (default: docs/assets/ludo/sprites,
  made in Ludo.ai; the brief's pixel art is still in docs/assets/sprites)
- Sprite names are decided in src/content/artPack.ts, kinds in
  src/content/dragons.ts. Screens never build sprite names.
- Dragons move (29 December 2026): idle, wings and fire sheets from Ludo.ai, built by
  scripts/build-dragon-moves.py. A new kind needs all three per stage and sex, and every move must
  start and end in the pose of its still picture. Only one dragon per screen moves, to save memory.
- Never swap a dragon's image view for another one: a new view is empty until its picture is decoded,
  which flickers. The still picture stays mounted under the moving sheets (src/ui/Moves.tsx).

## Design (22 December 2026)
- The owner chose the "Modern" concept: white, rounded colour tiles, Gabarito for
  titles, Figtree for text. It replaces the brief's pixel look. A "Retro" concept was
  dropped; never mix its yellow box, outlines or stripes in.
- Light and dark theme (29 December 2026), picked in Settings. Screens take colours from useColors or
  makeStyles in src/ui/theme.tsx, never from a fixed theme. Add a colour to both themes.
- The scene behind the dragon follows the phone's clock in both themes (asked by the owner, 29 December
  2026): morning from 5, day from 9, evening from 17, night from 21 (src/domain/daytime.ts). What lies on
  the picture uses skyTheme, not the user's theme.
- Colours, fonts and sizes come from src/theme.ts, parts from src/ui. The tile colour
  of a dragon kind is in src/content/dragons.ts.
- Text on orange is ink, not white.
- Eggs and Sootlings sit in the nest; from Scorchet up a dragon stands on the grass (decided by the
  owner, 29 December 2026). The rule is IN_NEST in src/content/artPack.ts.

## Scan from anywhere (30 December 2026)
- Asked by the owner: Scan sits in the middle of the bottom menu, beside the button on the nest. Pages over the
  tabs show it in the same place: give their Screen the `scan` prop (src/ui/ScanTab.tsx). Left out on start,
  focus (has its own), reward, hatch, evolve, and before setup is done.
- The button is large, round and stands out above the menu (asked by the owner). Screen leaves room for it.
- Every scan button calls `scan` from useClutch, never Core NFC directly.

## Names (22 December 2026)
- Naming a dragon is optional. An empty name becomes the default: the kind ("Ember"),
  numbered when taken ("Ember 2"). The rules are in src/domain/naming.ts.
- Screens never write a fallback name themselves: use labelOf, whoOf or dragonName
  from src/content/dragons.ts.

## Focus types (29 December 2026)
- Asked by the owner: users add their own types beside Anything, Work, Study, Reading and Chores. One list
  for all dragons, kept as the setting `focus_types` and in backups. Rules are in src/domain/focusTypes.ts.
- Show a type with focusTypeName from src/content/texts.ts. A type never changes XP.
- The questions stay in the dragon's world: "What is Ember training for?", "What keeps the egg warm?".

# Clutch

Tap a dragon egg on your key ring. Your apps lock, you focus, and the egg starts to hatch.

Version 1 MVP from `docs/clutch-brief.pdf`: plain NFC stickers (no light, no vibration,
no Bluetooth egg). iPhone and Android, on the same native API. Development
happens on a Mac, so iPhone comes first in this file and in the work.
Rules for working on the code are in `CLAUDE.md`; ideas that are not built yet are in `docs/ideas.md`.

## What is in it

| Part | Where |
|---|---|
| XP, levels, cracks, hatching, tap table (pure, tested) | `src/domain/` |
| Kinds, stages, sprite names, all texts | `src/content/` |
| SQLite schema, migrations, repositories | `src/db/` |
| Start, pause, early end, finish (one place) | `src/session/events.ts` |
| Statistics, worked out from the sessions (pure, tested) | `src/domain/stats.ts` |
| Prepared for accounts: the only fields that may leave the phone. Nothing is sent yet | `src/domain/sync.ts`, `src/account/` |
| Screens (expo-router) | `app/` |
| Look: colours, fonts, sizes | `src/theme.ts` |
| Buttons, tiles, bars and the timer ring | `src/ui/` |
| Dragon names and the default name (pure, tested) | `src/domain/naming.ts` |
| Native layer, same API on both platforms | `modules/clutch-native/` |
| iOS: Screen Time blocking, Core NFC, local notification | `modules/clutch-native/ios/` |
| iOS Screen Time extensions (end on time, block again after a pause, shield screen) | `targets/` |
| Android: NFC entry, foreground service, usage-stats blocker, block screen | `modules/clutch-native/android/` |

## First run

Needs Node 22.13+, and a development build (Expo Go can't run this app).

```bash
npm install
```

```bash
npm test
```

```bash
npx tsc --noEmit
```

### iPhone, full app (paid Apple developer account)

Written for Xcode 27.3, which needs macOS 26.6 or later and an iPhone with iOS 17 or later.
Development builds need no request to Apple.

Once:

1. Xcode → Settings → Accounts: your Apple Account shows the paid team (without
   "Personal Team"). Copy its Team ID from developer.apple.com/account → Membership details,
   and accept any open agreement there.
2. Write the Team ID to `.env.local`, which git ignores:

```bash
echo "APPLE_TEAM_ID=ABCDE12345" > .env.local
```

3. Connect the iPhone by cable, trust the Mac, and turn on Settings → Privacy & Security →
   Developer Mode on the iPhone.
4. Install the packages and make the Xcode project. Do this again after a change to `app.json`,
   `targets/` or the packages, and after a free build:

```bash
npm install
```

```bash
npm run ios:setup
```

Build:

1. Start the bundler and leave it running: `npm start`
2. In a second terminal: `open ios/Clutch.xcworkspace`
3. In the **Signing & Capabilities** tab, the targets **Clutch**, **ClutchMonitor** and **ClutchShield**
   show your team and no red error. Xcode registers the ids `app.clutch.focus`,
   `app.clutch.focus.device-activity-monitor` and `app.clutch.focus.shield-config`, the App Group
   `group.app.clutch.focus`, NFC and Family Controls (Development) by itself.
4. Choose the scheme **Clutch** and your iPhone at the top, and press **Run**.

Make the first build in Xcode, not with `npx expo run:ios --device`: with a team set, that command
does not let Xcode create missing signing profiles. On Xcode 27.2 it was also reported to stop with
"identified as 'com.apple.dt.Xcode'" (expo/expo issue 52721). Once Xcode has built the app,
`npm run ios` is worth a try. If only JavaScript changed, `npm start` is enough.

On iPhone, eggs are read with **Scan the egg**. For tap-and-go, open a dragon in the
Dragons tab, copy its Shortcuts link, and make a Shortcuts automation: *NFC → scan the egg →
Open URLs → paste the link*, with *Ask Before Running* off.

In a development build, open the gear on the nest → **Test panel** to write an Ember or Moss egg to
an NTAG213/215 sticker (this works on iPhone and Android).

### iPhone with a free Apple account (test build)

A free account (Personal Team) can't sign Family Controls or NFC, so this build leaves
them out: it blocks no apps and can't scan or write stickers. Sessions, XP, hatching,
evolutions, statistics, backup and the finish notification work. It is a separate app, "Clutch Test"
(`app.clutch.focus.free`), so the full app's id stays unused until the paid account.

Once:

1. Xcode → Settings → Accounts: add your Apple Account. Then **Manage Certificates** → **+** →
   **Apple Development**.
2. Connect the iPhone by cable and trust the Mac. Turn on Settings → Privacy & Security →
   Developer Mode on the iPhone (it shows up after Xcode has seen the phone), and restart it.
3. Make the Xcode project:

```bash
npm install
```

```bash
npm run ios:free:setup
```

Build and install. A free signature lasts 7 days: when the app stops opening, run
`npm run ios:free:setup` and this again:

```bash
npm run ios:free
```

The first time, the iPhone asks you to trust the developer: Settings → General →
VPN & Device Management. The app loads its code from the Mac, so keep the terminal open
and both on the same Wi-Fi. If only the code changed, `npm start` is enough.

If Xcode says the bundle id is not available, pick your own and use it in both commands:
`CLUTCH_FREE_BUNDLE_ID=com.yourname.clutchtest npm run ios:free:setup`.

In this build **Tap the egg (test)** replaces scanning. A real NFC sticker can still start
a session through the Shortcuts automation described above, because there iOS reads the sticker.

Dragons don't
move to the full app by themselves: save a backup in one and restore it in the other. Then delete
Clutch Test, because both apps answer to `clutch://` links.

### Android (real phone with NFC, USB debugging on, Android SDK installed)

```bash
npx expo run:android --device
```

Then open Clutch once by hand (Android won't send tags to an app that was never opened).

## Backup and restore

Settings (the gear on the nest) → **Backup and restore**. *Save a backup* writes one JSON file and opens
the share sheet, so the user chooses where it goes (files, a drive, an email to
themselves). The app sends nothing anywhere on its own.

*Restore from a file* merges, it never wipes: dragons are matched by egg id,
sessions by session id, and a matched dragon only gains the XP of sessions it
didn't have. Restoring the same file twice changes nothing, and restored
sessions don't replay celebrations. The rules are in `src/domain/backup.ts`.
On iPhone the apps to block are kept by Screen Time, not in the file, so they
are picked again in Setup.

iPhone's iCloud device backup includes the database as usual. A session that
was running when that backup was made ends as interrupted on the restored
iPhone, because its device ID (kept in a file excluded from backups) differs.

Android's own backup (to the user's Google account, and phone-to-phone copy
during setup) stays on, but only for the dragon database. The rules come from
`modules/clutch-native/plugin/withBackupRules.js`. The running session and
caches are never backed up, so a session can't come back on another phone.

## Using different art

Sprites are looked up by name, never by path:

```bash
npm run assets -- path/to/your/sprites
```

This copies the PNGs to `assets/sprites/` and regenerates `src/content/sprites.generated.ts`.
Without a folder it uses `docs/assets/ludo/sprites`, the art made in Ludo.ai.
`scripts/build-ludo-pack.py` makes that folder from the original Ludo.ai images.
If the names or export scale differ, change `src/content/artPack.ts`
(`EXPORT_SCALE`, `PIXEL_ART`, `spriteNames`, `SCENE`). A new kind is one entry in `src/content/dragons.ts`.

The moving dragons (breathing, wings and tail, fire) are sheets of frames, also made in Ludo.ai.
`python3 scripts/build-dragon-moves.py path/to/ludo/sheets` cuts them to `assets/moves/` and regenerates
`src/content/moves.generated.ts`. How often each move plays is decided in `src/domain/idle.ts`.
A dragon without all three moves breathes in code (Frost does).
`npm test` fails if a kind is missing a sprite. App icons:
`python3 scripts/make-icons.py path/to/icon.png path/to/sprite.png`.

## Test panel

Development builds only (`npx expo run:ios --device` makes one). Open it with
the gear on the nest → **Test panel**, or **Panel** during a session.

- **Add a dragon:** pick Ember, Moss or Frost, then start hatching it in a fast session,
  hatch it at once with the real hatch screen, or only add the egg. No sticker needed.
- **Session:** run at 10×, 60× or 300×, skip minutes, leave only 30 seconds, or
  end as completed, ended early or stopped by a restart. The native side does the
  skipping, so blocking, the notification and XP work as in a real session. The
  speed only counts while Clutch is open. **Act as if I tapped the egg** pauses,
  continues or ends a session without a sticker; skipping also moves a pause on.
- **Dragon:** jump to any stage with its real hatch or evolve screen, go back to
  an egg, add XP, choose boy or girl for the next hatch.
- **Sky in the nest:** show morning, day, evening or night, until the app is closed.
- **Eggs:** fake taps, fake new eggs, write stickers. Each write is read back and compared; only
  "Written and checked" means the sticker is good. Writing again gives a sticker a new egg ID.
- **App:** permissions at a glance, Setup, sample dragons, four weeks of sample
  sessions for the statistics, what a later sync would send, delete all data.

Going back a stage deletes that dragon's sessions, so don't use the panel on
dragons you want to keep.

## Checks only a real phone can do

iPhone, free test build:

1. Settings → Test panel → Add a dragon → pick one → **Add and start hatching at 60×**: after the
   countdown a 25-minute session takes about 25 seconds and gives 250 XP. Four of them hatch the egg.
2. **Add and hatch it now**: the reward, the hatch screen and the name field come in turn.
3. During a session press **Tap the egg (test)**: "Pause or end?" opens. Pause and continue.
4. At 1×, leave 30 seconds, lock the iPhone and wait: the finish notification arrives.
5. Close and reopen Clutch Test: the dragons are still there.

iPhone, full app, after building:

1. Press **Scan the egg** and hold the iPhone to a written egg: the egg is
   connected (Setup first, the first time).
2. Set up the Shortcuts automation, then tap the egg with Clutch closed: Clutch
   opens and the 5-second countdown starts. Also with Clutch open.
3. Hold the iPhone on the egg for 5 seconds: one tap only.
4. Pick one app in Settings → Apps to block, start a session, open that app: the
   Clutch shield covers it.
5. Call the iPhone during a session: the call is never covered.
6. Scan the same egg during a session: "Pause or end?", with a 60-second wait before End.
   Pause: the shield lifts and the timer stops. Scan again: both come back.
   Pause again, close Clutch and wait out the 10 minutes in total: the notification
   comes and the shield is back on time, without opening Clutch.
   After the session, Stats shows the pause under Time paused.
7. Lock the iPhone, close Clutch and wait for the end: the shield lifts on time
   and the finish notification arrives.
8. Restart the iPhone mid-session: the session comes back as `interrupted` with
   XP up to the last minute.
9. Move the clock forward an hour mid-session: no extra XP.
10. Turn off Screen Time access for Clutch mid-session: the timer goes on and the
    Focus screen says blocking is off.

Android, after building:

1. With Clutch closed and the phone unlocked, tap a written egg: Clutch opens, the egg
   is connected (Setup first, the first time).
2. Tap again: the 5-second countdown starts without touching the screen. Also with Clutch open.
3. Leave the phone on the egg for 5 seconds: one tap only.
4. Pick one app in Settings → Apps to block, start a session, open that app: it is covered
   within about a second, also after swiping Clutch away.
5. Call the phone during a session: the call is never covered.
6. Tap the same egg during a session: "Pause or end?", with a 60-second wait before End.
   Pause, open a blocked app and wait out the 10 minutes: it is covered again by itself.
7. Restart the phone mid-session: the session comes back as `interrupted` with XP up
   to the last minute.
8. Move the clock forward an hour mid-session: no extra XP, the session ends on time.
9. Turn off usage access mid-session: the timer goes on and the Focus screen says
   blocking is off.
10. Tap with the screen locked: nothing happens.

Look and names, iPhone first, then Android:

1. Open every tab, start a session and open "Pause or end?": nothing is cut off, also
   with a larger text size in the phone's settings.
2. Settings → Test panel → jump to Sootling, tap the name field: the field and **Say hello** stay
   above the keyboard. Leave it empty: the dragon is called Ember (or Ember 2).
3. Dragons → tap the dragon → change the name, then empty it: the default name is back.
4. Open a blocked app during a session: the block screen is teal with an orange button.
5. Watch a dragon in the nest for a minute: it breathes, moves its wings and tail, and breathes fire now
   and then, without jumps. With Reduce Motion on in the phone's settings it stands still.
6. Settings → Look → Dark: every screen turns dark, except the sky behind the dragon. Close and reopen Clutch:
   it is still dark, without a white flash after the splash screen.
7. Swipe on the nest from a Sootling to a Scorchet: the nest fades out, and the Scorchet stands on the grass.
   Swipe back: the nest returns.
8. Settings → Test panel → Sky in the nest: pick each time of day and look at the nest. The name, the gear and
   the phone's own clock stay readable. Then pick "By the phone's clock".

Backup, iPhone first, then Android:

1. Finish two sessions, then Settings → Backup and restore → Save a backup, and
   save the file to Files (iPhone) or Drive.
2. In a development build, Settings → Test panel → Delete all data. Then connect the egg
   again and restore the file: the dragon comes back at the same XP and level,
   with no hatch or evolve screen.
3. Restore the same file again: "Nothing new".
4. Restore a file that isn't a backup (any photo): an error, nothing changed.
5. Android only, system backup: with a dragon that has XP, run
   `adb shell bmgr backupnow app.clutch.focus`, uninstall Clutch, build it
   again and open it: the dragon is back, and no session is running.

## Known limits (accepted for version 1)

- iPhone: TestFlight and App Store builds need Apple's Family Controls (Distribution)
  approval for the app and both extensions.
- iPhone: a Screen Time schedule fires on wall-clock time. If the clock is moved forward,
  the shield can stay up until Clutch is opened; XP still uses a monotonic clock.
- iPhone: Screen Time can be up to a minute or so early or late in blocking again after
  a pause while Clutch is closed. Opening Clutch puts it right at once.
- iPhone: tap-and-go needs a Shortcuts automation; otherwise the user presses Scan the egg.
- Dragons survive a lost or wiped phone only through a backup file or the phone's
  own backup. There are no accounts or sync.
- A copied sticker works as well as the original.
- The user can always switch the blocker off in system settings.

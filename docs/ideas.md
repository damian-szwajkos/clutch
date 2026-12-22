# Ideas for later

Every idea from the design talks, so nothing gets lost. None of it is part of
version 1. Copied from docs/clutch-brief.pdf ("Ideas for later" and "The egg as
hardware"). Keep this file up to date.

> Status note, 21 December 2026: the owner asked for an iPhone version now, beside
> Android. See "iPhone" below and the iOS section of CLAUDE.md.
> 21 December 2026: the owner asked for backup and restore by file. See "Backup
> and accounts" below. Everything else here is still for later.

## Raising dragons

- **Embers.** A second currency, one per focus minute, spent in the shop. The
  first idea was to pay with XP, but then buying a hat would shrink the dragon.
  They are never sold for money.
- **Shop and gear** in three slots: head, back and charm. Sprites exist
  (`docs/assets/sprites/later-*`).

  | Gear | Embers | Effect |
  |---|---|---|
  | Forge goggles | 120 | 10% more XP in sessions over 50 minutes |
  | Dawn lantern | 90 | 5 extra embers for starting before 9:00 |
  | Iron helm | 200 | One early stop a week costs nothing |
  | Road satchel | 150 | A streak survives one missed workday a week |
  | Night cape, tiny crown | 260, 300 | Just for looks |

- **Three forms at level 15,** based on habits: Dawn (mostly before 9:00),
  Steady (same hours daily), Deep (long sessions).
- **Care meters:** Fed, Rested and Bond, filled by focus. They may sink, but the
  dragon never dies.
- **Dragon stats:** Grit (sessions finished), Rhythm (same hours), Depth
  (longest session).
- **More kinds.** Night already has a purple egg and sprites. Each kind could
  get its own baby look.

## Focus

- **Focus log:** minutes per day against a goal, best hours, sessions finished.
  Bars and a heat map are designed.
  *22 December 2026: the owner wants a statistics screen later. Also show the
  number of dragons and focus time per dragon. Built the same day (Stats tab),
  with focus and pause time saved per session. A daily goal and a heat map are
  still for later.*
- **Workday streaks** that ignore weekends.
- **A 2-minute break** from the blocked screen, with a limit.
  *22 December 2026: the owner asked for a pause instead, and it is built. The
  egg pauses and continues, 10 minutes in total per session. A break button on
  the blocked screen itself is still for later.*
- **Laptop blocking,** first as a browser extension, because many work
  distractions are there.

## The device

- **Egg pendant** with a claw as its cap, at least as wide as a ping pong ball.
  Three shell colours from one mould.
- **Desk claw,** a weighted stand that holds the egg, and a **travel claw** with
  a tag for the same dragon.
- **Living egg** that blinks on tap, then glows and buzzes at the end. See "The
  egg as hardware" below.
- **Signed tags,** such as NTAG 424 DNA, that give a new code per tap. Without
  them, a copied tag is a free dragon.
- **Lost egg:** link a replacement to the same dragon. **Given away:** release an
  egg so a new owner can start fresh.
- **QR code on the package.** Asked by the owner on 22 December 2026 as a way to
  add a dragon. Proposed instead: the egg tap adds it, a code on the box leads to
  the app, and a one-time code inside replaces a lost egg. Not decided.

## Platform and business

- **Backup and accounts.** Needed before selling anything.
  *Backup started 21 December 2026 at the owner's request: a backup file the
  user saves and restores by hand (Dragons → Backup and restore). It merges by
  egg id and session id, so restoring twice is safe. No accounts, no server,
  no automatic upload. Accounts and sync are still for later. Android's own
  system backup is limited to the dragon database by backup rules.*
  *22 December 2026: the owner asked for a plan. Phone only for now, and the
  database is prepared: it marks what was never sent. Later: optional sign-in,
  every session saved on the phone first and sent when there is internet, merged
  by session id. Never send which apps are blocked.*
- **iPhone.** A tap shows a notification that the user has to press. Blocking
  needs Apple's Family Controls approval, for the app and for each Screen Time
  extension. Ask early.
  *Started 21 December 2026 at the owner's request: Core NFC scan button,
  Shortcuts automation for tap-and-go, Screen Time blocking with a monitor and
  a shield extension. Distribution approval for Family Controls is still to
  request.*
- **Selling:** one egg is a complete product, more eggs are extras. Don't sell a
  quarter of an app.
- **Name check** for "Clutch" before any public use.

## Suggested order

Backup, then shop and log, then signed tags and the real egg, then iPhone and
laptop. Let the two-week user test change this order.

## Tried on paper and dropped

- Tying a colour or kind to a type of work. The user decides instead.
- "Ask me" as a session length. It breaks starting with one tap.
- Starting with a ready dragon. It now starts as an egg.
- Choosing male or female in the shop. It is a surprise.

## The market in short

| Product | What it does | What Clutch adds |
|---|---|---|
| Brick, $59, and Bloom Card, $39 | NFC object that blocks apps | A reason to come back |
| Blorb, $30 | Magnetic character that locks apps. No raising or XP on its site | A creature that grows |
| DragonX | Hatches dragons from focus sessions. App only, about 1,200 Android downloads early in 2026 | The physical ritual |
| Focus Friend | Cosy focus pet. About 1.4 million downloads by January 2026 | The egg in your hand, and evolution |

No product was found that joins a collectible device with a pet that is raised
and evolves. That search was short, so repeat it before investing in hardware.
Keep "Tamagotchi" and "Pokémon" out of names, texts and store pages.

---

# The egg as hardware

Not part of version 1. The app works the same with a 1 dollar sticker, because
every version of the egg carries the same NFC data.

Screens for it: `docs/assets/screens/Device.png`, `Glow.png`, `Six.png`,
`Pendants.png`.

## Three ways to build it

| Egg | What it can do | What it needs |
|---|---|---|
| A. Quiet | Opens the app and starts the session | An NFC tag. No battery |
| B. Spark | The same, and it lights up while the phone touches it | An NFC chip that powers a small light from the phone. No battery. It can't signal the end of a session |
| C. Living | Blinks on tap, then glows and buzzes when the session ends | Bluetooth chip, battery, light, vibration motor, charging port |

## How the living egg works

1. The nRF52840 chip has Bluetooth and can act as the NFC tag itself. It sleeps
   until a phone touches it, and that touch wakes it.
2. The app opens as usual and sends the session length over Bluetooth.
3. The egg counts down on its own, so it still signals if the phone is in
   another room. During focus it stays dark.
4. If the user stops early, the app tells the egg to stop too.

The app then also needs Bluetooth permission, a pairing step and a battery
indicator. The egg needs its own small program. (In the app, start, early end
and finish already go through `src/session/events.ts` for this.)

## Size

40 mm wide and about 53 mm tall. A ready-made XIAO nRF52840 board is
21 × 17.8 mm and a 150 mAh battery is about 20 × 26 × 4 mm, so both fit. That is
big for a trouser pocket, and fine on a bag or a desk. Keep the NFC antenna at
the front, away from the battery and the metal ring.

## Cost of one prototype

| Part | About |
|---|---|
| XIAO nRF52840 board, with Bluetooth, NFC, charging and a small colour light | $10 to 12 |
| Battery, 100 to 150 mAh | $6 |
| Vibration motor | $2 |
| NFC antenna, brighter light, wires and 3D-printed shell (estimate) | $7 to 10 |
| **One working egg** | **$25 to 30**, plus tools |

## One-time cost to sell it in the EU

| Item | Low | High |
|---|---|---|
| Mould for a two-part shell | $8,000 | $25,000 |
| Early radio noise check | $500 | $2,000 |
| CE tests for a radio product, with a pre-certified module | $3,000 | $8,000 |
| Bluetooth listing, if its name or logo is used | $0 | $12,000 |
| Battery transport papers | $0 | $7,000 |
| **Total** | **$11,500** | **$54,000** |

This leaves out circuit design, the egg's program, stock and US approval.
Selling also brings yearly recycling registration, about €5,300 for five EU
countries from one provider. At 1,000 eggs, expect very roughly $12 to 18 in
parts and assembly each. That last figure is an estimate, so get quotes.

**Best order:** stickers, then one hand-made living egg, then 10 to 20 printed
ones for testers. Pay for a mould only after people ask to buy one.

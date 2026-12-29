/** What the test panel can do. Never reachable in release builds. */
import * as Crypto from 'expo-crypto';
import { useSyncExternalStore } from 'react';
import { defaultNameFor } from '@/content/dragons';
import { resetDragon } from '@/db/dev';
import { connectEgg, getSetting, listDragons, markSessionsSeen, saveFinishedSession, setSetting, updateDragon, type Dragon } from '@/db/repo';
import type { Daytime } from '@/domain/daytime';
import { planStageJump, type TestSpeed } from '@/domain/devtools';
import { newEggId } from '@/domain/egg';
import type { Stage } from '@/domain/progress';
import { isHatched, type Sex } from '@/domain/rules';

// ---------- speed and time of day ----------

let speed: TestSpeed = 1;
/** Null: by the phone's clock. */
let daytime: Daytime | null = null;
const listeners = new Set<() => void>();

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export function setTestSpeed(value: TestSpeed) {
  speed = value;
  listeners.forEach((l) => l());
}

export function setTestDaytime(value: Daytime | null) {
  daytime = value;
  listeners.forEach((l) => l());
}

/** The test speed, kept until the app is closed. */
export const useTestSpeed = (): TestSpeed => useSyncExternalStore(subscribe, () => speed);

/** The time of day picked in the test panel, kept until the app is closed. */
export const useTestDaytime = (): Daytime | null => useSyncExternalStore(subscribe, () => daytime);

// ---------- XP ----------

/**
 * Adds a finished session of `minutes`, as if it happened. `quiet` sessions
 * count as seen, so they show no reward screen.
 */
export async function devAddMinutes(dragonId: string, minutes: number, quiet = false) {
  if (!__DEV__ || minutes <= 0) return;
  // A quiet session ends a little earlier, so the reward counts only the shown one.
  const endedAt = Date.now() - (quiet ? 120_000 : 0);
  const id = Crypto.randomUUID();
  await saveFinishedSession(
    {
      id,
      dragonId,
      plannedMinutes: minutes,
      startedAt: endedAt - minutes * 60_000,
      endedAt,
      elapsedMs: minutes * 60_000,
      pausedMs: 0,
      outcome: 'completed',
    },
    { random: Math.random(), forceSex: (await getSetting('force_sex')) as Sex | null },
  );
  if (quiet) await markSessionsSeen([id]);
}

/** Bring a dragon to the start of a stage. The hatch or evolve screen follows as usual. */
export async function devJumpToStage(dragon: Dragon, stage: Stage) {
  if (!__DEV__) return;
  const jump = planStageJump(dragon.xp, stage);
  const young = stage === 'egg' || stage === 'sootling';
  if (jump.reset) {
    // An egg hatches again with a new surprise and a new name.
    await resetDragon(dragon.id, young ? { sex: null, name: null } : { sex: dragon.sex, name: dragon.name });
  }
  await devAddMinutes(dragon.id, jump.quietMinutes, true);
  // Skipping the hatch screen also skips naming.
  if (!young && !dragon.name) await updateDragon(dragon.id, { name: defaultNameFor(dragon, await listDragons()) });
  await devAddMinutes(dragon.id, jump.shownMinutes);
}

/** A new egg of this kind, as if its sticker was tapped. It goes to the nest. */
export async function devAddEgg(kind: string): Promise<Dragon> {
  const d = await connectEgg(newEggId(Crypto.getRandomBytes(8)), kind);
  await setSetting('current_dragon_id', d.id);
  return d;
}

const SAMPLES: readonly { kind: string; name: string | null; minutes: number }[] = [
  { kind: 'ember', name: null, minutes: 50 },
  { kind: 'moss', name: 'Bean', minutes: 120 },
  { kind: 'ember', name: 'Pickle', minutes: 600 },
  { kind: 'moss', name: 'Fern', minutes: 2_000 },
  { kind: 'ember', name: 'Toast', minutes: 5_000 },
];

/** One new dragon in each stage, to look at the lists and screens. */
export async function devAddSamples() {
  if (!__DEV__) return;
  for (const s of SAMPLES) {
    const d = await connectEgg(newEggId(Crypto.getRandomBytes(8)), s.kind);
    await devAddMinutes(d.id, s.minutes, true);
    if (s.name) await updateDragon(d.id, { name: s.name });
  }
}

/**
 * Four weeks of sessions, shared out over all dragons, to fill the statistics.
 * They give XP like real ones. A dragon that hatches on the way gets the default name.
 */
export async function devAddHistory(dragons: readonly Dragon[], now = Date.now()) {
  if (!__DEV__ || !dragons.length) return;
  const forceSex = (await getSetting('force_sex')) as Sex | null;
  const ids: string[] = [];
  let n = 0;
  for (let back = 28; back >= 1; back--) {
    const day = new Date(now);
    day.setDate(day.getDate() - back);
    const weekend = day.getDay() === 0 || day.getDay() === 6;
    for (const hour of weekend ? [11] : [9, 10, 14, 20].slice(0, 2 + (back % 3))) {
      n++;
      if (n % 7 === 0) continue;
      const plannedMinutes = [25, 50, 25, 15, 90][n % 5];
      const outcome = n % 11 === 0 ? 'interrupted' : n % 6 === 0 ? 'ended_early' : 'completed';
      const minutes = outcome === 'completed' ? plannedMinutes : Math.floor(plannedMinutes * 0.6);
      const pausedMs = n % 4 === 0 ? (2 + (n % 6)) * 60_000 : 0;
      const startedAt = day.setHours(hour, (n * 7) % 50, 0, 0);
      const id = Crypto.randomUUID();
      const elapsedMs = minutes * 60_000;
      await saveFinishedSession(
        { id, dragonId: dragons[n % dragons.length].id, plannedMinutes, startedAt, endedAt: startedAt + elapsedMs + pausedMs, elapsedMs, pausedMs, outcome },
        { random: Math.random(), forceSex },
      );
      ids.push(id);
    }
  }
  await markSessionsSeen(ids);
  for (const d of await listDragons()) {
    if (!d.name && isHatched(d.xp)) await updateDragon(d.id, { name: defaultNameFor(d, await listDragons()) });
  }
}

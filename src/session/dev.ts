/** What the test panel can do. Never reachable in release builds. */
import * as Crypto from 'expo-crypto';
import { useSyncExternalStore } from 'react';
import { kindOf } from '@/content/dragons';
import { resetDragon } from '@/db/dev';
import { connectEgg, getSetting, markSessionsSeen, saveFinishedSession, updateDragon, type Dragon } from '@/db/repo';
import { planStageJump, type TestSpeed } from '@/domain/devtools';
import { newEggId } from '@/domain/egg';
import type { Stage } from '@/domain/progress';
import type { Sex } from '@/domain/rules';

// ---------- speed ----------

let speed: TestSpeed = 1;
const listeners = new Set<() => void>();

export function setTestSpeed(value: TestSpeed) {
  speed = value;
  listeners.forEach((l) => l());
}

/** The test speed, kept until the app is closed. */
export function useTestSpeed(): TestSpeed {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => speed,
  );
}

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
  if (!young && !dragon.name) await updateDragon(dragon.id, { name: kindOf(dragon.kind).name });
  await devAddMinutes(dragon.id, jump.shownMinutes);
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

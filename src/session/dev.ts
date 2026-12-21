/** Developer-build shortcuts. Never reachable in release builds. */
import * as Crypto from 'expo-crypto';
import { saveFinishedSession, getSetting } from '@/db/repo';
import type { Sex } from '@/domain/rules';

/** "Skip ahead": adds a finished session of `minutes`, as if it happened. */
export async function devAddMinutes(dragonId: string, minutes: number) {
  if (!__DEV__) return;
  const now = Date.now();
  const forced = (await getSetting('force_sex')) as Sex | null;
  await saveFinishedSession(
    {
      id: Crypto.randomUUID(),
      dragonId,
      plannedMinutes: minutes,
      startedAt: now - minutes * 60_000,
      endedAt: now,
      elapsedMs: minutes * 60_000,
      outcome: 'completed',
    },
    { random: Math.random(), forceSex: forced },
  );
}

import { XP_PER_MINUTE, xpForSession } from './progress';
import { celebrationFor, isHatched, pickSex, type Celebration, type Sex } from './rules';

export const OUTCOMES = ['completed', 'ended_early', 'interrupted'] as const;
export type Outcome = (typeof OUTCOMES)[number];

/**
 * Focus minutes of a finished session, without pauses.
 * completed: all planned minutes. ended_early / interrupted: full minutes so far
 * (for interrupted, `elapsedMs` is the time at the last saved heartbeat).
 */
export function focusMinutesFor(outcome: Outcome, elapsedMs: number, plannedMinutes: number): number {
  if (outcome === 'completed') return plannedMinutes;
  return Math.min(Math.max(0, Math.floor(elapsedMs / 60_000)), plannedMinutes);
}

/** XP for a finished session: the same for every focus minute. */
export function xpForOutcome(outcome: Outcome, elapsedMs: number, plannedMinutes: number): number {
  if (outcome === 'completed') return plannedMinutes * XP_PER_MINUTE;
  return xpForSession(elapsedMs, plannedMinutes);
}

export type DragonGrowth = { xp: number; sex: Sex | null };

export type GrowthResult = DragonGrowth & {
  hatchedNow: boolean;
  celebration: Celebration;
};

/**
 * Add XP to a dragon. At 1,000 XP the sex is picked once, 50/50, and never
 * changes again. `random` is in [0, 1); `forceSex` is for developer builds.
 */
export function applyXp(d: DragonGrowth, award: number, random: number, forceSex?: Sex | null): GrowthResult {
  const xp = d.xp + Math.max(0, award);
  const hatchedNow = !isHatched(d.xp) && isHatched(xp);
  const sex = d.sex ?? (hatchedNow ? (forceSex ?? pickSex(random)) : null);
  return { xp, sex, hatchedNow, celebration: celebrationFor(d.xp, xp) };
}

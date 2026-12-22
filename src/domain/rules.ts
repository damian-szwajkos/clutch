/**
 * Proposed defaults from the brief. Each one is a named constant so it is easy to change.
 * Pure TypeScript: no React, no database, no native code.
 */
import { cracksForXp, levelForXp, stageForLevel, xpForLevel, type Stage } from './progress';

export const SESSION_LENGTHS = [15, 25, 50, 90] as const;
export type SessionLength = (typeof SESSION_LENGTHS)[number];
export const DEFAULT_MINUTES: SessionLength = 25;

/** Countdown after a tap, to change the length or cancel. */
export const COUNTDOWN_SECONDS = 5;
/** A second read of the same egg within this window is the same touch. */
export const TAP_DEBOUNCE_MS = 2_000;
/** End only works after this wait. */
export const END_EARLY_WAIT_MS = 60_000;
/** All pauses of one session together. After that it goes on by itself. */
export const PAUSE_LIMIT_MS = 10 * 60_000;
/** With less than this left, a pause is not offered. The native side has the same rule. */
export const MIN_PAUSE_MS = 60_000;
/** The native side saves a heartbeat this often. */
export const HEARTBEAT_MS = 60_000;

export const HATCH_LEVEL = 5;
export const HATCH_XP = xpForLevel(HATCH_LEVEL); // 1,000
export const MAX_CRACKS = 3;

export const STAGE_ORDER: readonly Stage[] = ['egg', 'sootling', 'scorchet', 'cindrake', 'highwyrm'];
/** First level of each stage (mirrors STAGES in progress.ts). */
export const STAGE_FROM_LEVEL: Record<Stage, number> = {
  egg: 1,
  sootling: 5,
  scorchet: 10,
  cindrake: 15,
  highwyrm: 30,
};

export const SESSION_TYPES = ['anything', 'work', 'study', 'reading', 'chores'] as const;
export type SessionType = (typeof SESSION_TYPES)[number];

export type Sex = 'm' | 'f';

export function isSessionLength(n: number): n is SessionLength {
  return (SESSION_LENGTHS as readonly number[]).includes(n);
}

export const stageForXp = (xp: number): Stage => stageForLevel(levelForXp(xp));

export const isHatched = (xp: number) => xp >= HATCH_XP;

/** Where the dragon is inside its current level, for the XP bar. */
export function levelProgress(xp: number) {
  const level = levelForXp(xp);
  const from = xpForLevel(level);
  const to = xpForLevel(level + 1);
  return { level, from, to, into: xp - from, span: to - from, fraction: (xp - from) / (to - from) };
}

/** Egg screen: progress toward hatching. */
export function eggProgress(xp: number) {
  const capped = Math.min(xp, HATCH_XP);
  return { xp: capped, of: HATCH_XP, cracks: cracksForXp(capped), fraction: capped / HATCH_XP };
}

/** Next stage after the current one, or null at the top. */
export function nextStage(stage: Stage): Stage | null {
  const i = STAGE_ORDER.indexOf(stage);
  return STAGE_ORDER[i + 1] ?? null;
}

/** Minutes of focus still needed to reach the next stage. */
export function minutesToNextStage(xp: number): number | null {
  const next = nextStage(stageForXp(xp));
  if (!next) return null;
  const needed = xpForLevel(STAGE_FROM_LEVEL[next]) - xp;
  return Math.ceil(needed / 10);
}

/**
 * Focus screen blocks: one per planned minute, or one per 2 minutes for 50
 * and one per 5 minutes for 90.
 */
export function focusBlocks(plannedMinutes: number): { count: number; minutesPerBlock: number } {
  const minutesPerBlock = plannedMinutes >= 90 ? 5 : plannedMinutes >= 50 ? 2 : 1;
  return { count: Math.ceil(plannedMinutes / minutesPerBlock), minutesPerBlock };
}

export type Celebration =
  | { kind: 'none' }
  | { kind: 'hatch' }
  | { kind: 'evolve'; stage: Exclude<Stage, 'egg' | 'sootling'> };

/**
 * What to celebrate after XP goes from `before` to `after`.
 * If one session crosses several levels, celebrate the final stage once.
 */
export function celebrationFor(before: number, after: number): Celebration {
  const from = stageForXp(before);
  const to = stageForXp(after);
  if (from === to) return { kind: 'none' };
  if (to === 'sootling') return { kind: 'hatch' };
  if (to === 'egg') return { kind: 'none' };
  // Crossing egg -> scorchet in one go still needs a name: hatch first.
  if (from === 'egg') return { kind: 'hatch' };
  return { kind: 'evolve', stage: to };
}

/** The surprise: 50/50 at hatching, decided once. `random` is in [0, 1). */
export const pickSex = (random: number): Sex => (random < 0.5 ? 'm' : 'f');

/** Pronoun helper: the egg is "it"; after hatching, he or she. */
export function pronoun(sex: Sex | null, form: 'subject' | 'object' | 'possessive' = 'subject'): string {
  if (!sex) return { subject: 'it', object: 'it', possessive: 'its' }[form];
  if (sex === 'm') return { subject: 'he', object: 'him', possessive: 'his' }[form];
  return { subject: 'she', object: 'her', possessive: 'her' }[form];
}

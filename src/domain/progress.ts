export const XP_PER_MINUTE = 10;
export type Stage = 'egg' | 'sootling' | 'scorchet' | 'cindrake' | 'highwyrm';

const STAGES: { from: number; stage: Stage }[] = [
  { from: 30, stage: 'highwyrm' },
  { from: 15, stage: 'cindrake' },
  { from: 10, stage: 'scorchet' },
  { from: 5, stage: 'sootling' },
  { from: 1, stage: 'egg' },
];

/** Total XP needed to reach a level: 0, 100, 300, 600, 1000 ... */
export const xpForLevel = (level: number) => 50 * level * (level - 1);

export function levelForXp(xp: number): number {
  let level = 1;
  while (xp >= xpForLevel(level + 1)) level++;
  return level;
}

export const stageForLevel = (level: number): Stage =>
  STAGES.find((s) => level >= s.from)!.stage;

/** Only full minutes count, and never more than planned. */
export const xpForSession = (elapsedMs: number, plannedMinutes: number) =>
  Math.min(Math.max(0, Math.floor(elapsedMs / 60_000)), plannedMinutes) * XP_PER_MINUTE;

/** 0 to 3 cracks while the egg is warming, one per 250 XP. */
export const cracksForXp = (xp: number) => Math.min(3, Math.floor(xp / 250));

/** Rules for the test panel. Pure, like the rest of src/domain. */
import { XP_PER_MINUTE, xpForLevel, type Stage } from './progress';
import { STAGE_FROM_LEVEL } from './rules';

/** 1 is real time. At 60, a minute passes every second. */
export const TEST_SPEEDS = [1, 10, 60, 300] as const;
export type TestSpeed = (typeof TEST_SPEEDS)[number];

export const nextTestSpeed = (speed: TestSpeed): TestSpeed =>
  TEST_SPEEDS[(TEST_SPEEDS.indexOf(speed) + 1) % TEST_SPEEDS.length];

export type StageJump = {
  /** Take the dragon back to 0 XP first. */
  reset: boolean;
  /** Minutes added without a reward screen. */
  quietMinutes: number;
  /** Minutes added as the last session, whose reward shows the change. */
  shownMinutes: number;
};

/**
 * How to bring a dragon to the first XP of `target`. The last minute is kept
 * apart, so the real hatch or evolve screen plays, whatever came before.
 */
export function planStageJump(xp: number, target: Stage): StageJump {
  if (target === 'egg') return { reset: true, quietMinutes: 0, shownMinutes: 0 };
  const goal = xpForLevel(STAGE_FROM_LEVEL[target]);
  const reset = xp >= goal;
  const minutes = Math.ceil((goal - (reset ? 0 : xp)) / XP_PER_MINUTE);
  return { reset, quietMinutes: minutes - 1, shownMinutes: 1 };
}

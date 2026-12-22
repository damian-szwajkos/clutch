import { nextTestSpeed, planStageJump, TEST_SPEEDS } from './devtools';
import { XP_PER_MINUTE, type Stage } from './progress';
import { celebrationFor, stageForXp } from './rules';

const run = (xp: number, target: Stage) => {
  const jump = planStageJump(xp, target);
  const before = (jump.reset ? 0 : xp) + jump.quietMinutes * XP_PER_MINUTE;
  return { jump, before, after: before + jump.shownMinutes * XP_PER_MINUTE };
};

describe('jump to a stage', () => {
  const starts = [0, 500, 990, 1000, 4490, 4500, 20000, 43500, 90000];

  it.each(['scorchet', 'cindrake', 'highwyrm'] as const)('lands on %s and plays its evolution, from anywhere', (stage) => {
    for (const xp of starts) {
      const { before, after } = run(xp, stage);
      expect(stageForXp(after)).toBe(stage);
      expect(celebrationFor(before, after)).toEqual({ kind: 'evolve', stage });
    }
  });

  it('hatches from anywhere', () => {
    for (const xp of starts) {
      const { before, after } = run(xp, 'sootling');
      expect(celebrationFor(before, after)).toEqual({ kind: 'hatch' });
    }
  });

  it('only starts over when the dragon is already there or further', () => {
    expect(run(990, 'sootling').jump).toEqual({ reset: false, quietMinutes: 0, shownMinutes: 1 });
    expect(run(1000, 'sootling').jump.reset).toBe(true);
  });

  it('goes back to an egg without a reward', () => {
    expect(planStageJump(5000, 'egg')).toEqual({ reset: true, quietMinutes: 0, shownMinutes: 0 });
  });
});

it('the speed button goes round', () => {
  expect(TEST_SPEEDS.map(nextTestSpeed)).toEqual([10, 60, 300, 1]);
});

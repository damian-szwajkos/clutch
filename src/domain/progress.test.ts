import { cracksForXp, levelForXp, stageForLevel, xpForLevel, xpForSession, XP_PER_MINUTE } from './progress';

/** The table from the brief: stage, first level, total XP at start, focus time, 25-minute sessions. */
const TABLE = [
  { stage: 'egg', levels: [1, 4], xpAtStart: 0, focusMinutes: 0, sessions25: 0 },
  { stage: 'sootling', levels: [5, 9], xpAtStart: 1_000, focusMinutes: 100, sessions25: 4 },
  { stage: 'scorchet', levels: [10, 14], xpAtStart: 4_500, focusMinutes: 450, sessions25: 18 },
  { stage: 'cindrake', levels: [15, 29], xpAtStart: 10_500, focusMinutes: 1_050, sessions25: 42 },
  { stage: 'highwyrm', levels: [30, 30], xpAtStart: 43_500, focusMinutes: 4_350, sessions25: 174 },
] as const;

describe('progress table', () => {
  it.each(TABLE)('$stage starts at level $levels.0 with $xpAtStart XP', (row) => {
    const [first, last] = row.levels;
    expect(xpForLevel(first)).toBe(row.xpAtStart);
    expect(stageForLevel(first)).toBe(row.stage);
    expect(stageForLevel(last)).toBe(row.stage);
    expect(row.xpAtStart / XP_PER_MINUTE).toBe(row.focusMinutes);
    expect(Math.ceil(row.focusMinutes / 25)).toBe(row.sessions25);
  });

  it('stage boundaries are exact', () => {
    expect(stageForLevel(4)).toBe('egg');
    expect(stageForLevel(9)).toBe('sootling');
    expect(stageForLevel(14)).toBe('scorchet');
    expect(stageForLevel(29)).toBe('cindrake');
    expect(stageForLevel(99)).toBe('highwyrm');
  });

  it('xpForLevel follows 50 x n x (n - 1)', () => {
    expect([1, 2, 3, 4, 5].map(xpForLevel)).toEqual([0, 100, 300, 600, 1_000]);
  });

  it('levelForXp is the inverse at every boundary', () => {
    for (let level = 1; level <= 40; level++) {
      expect(levelForXp(xpForLevel(level))).toBe(level);
      if (level > 1) expect(levelForXp(xpForLevel(level) - 1)).toBe(level - 1);
    }
  });

  it('only full minutes count, never more than planned', () => {
    expect(xpForSession(17 * 60_000 + 59_000, 25)).toBe(170); // ended after 17 min 59 s
    expect(xpForSession(59_999, 25)).toBe(0);
    expect(xpForSession(-5_000, 25)).toBe(0);
    expect(xpForSession(3 * 60 * 60_000, 25)).toBe(250);
  });

  it('cracks: one per 250 XP, at most three', () => {
    expect([0, 249, 250, 500, 750, 999, 1_000, 5_000].map(cracksForXp)).toEqual([0, 0, 1, 2, 3, 3, 3, 3]);
  });
});

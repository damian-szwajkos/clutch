import { dayToDate, localDay, minutesByDragon, totals, weekMinutes, weekStart, type StatSession } from './stats';

const s = (iso: string, focusMinutes: number, over: Partial<StatSession> = {}): StatSession => ({
  dragonId: 'toast',
  startedAt: Date.parse(iso),
  utcOffsetMin: 60,
  focusMinutes,
  pausedMs: 0,
  outcome: 'completed',
  ...over,
});
const day = (iso: string) => localDay(Date.parse(iso), 0);

describe('days and weeks', () => {
  it('weeks start on Monday, also over a new year', () => {
    expect(weekStart(day('2026-12-22T12:00Z'))).toBe(day('2026-12-21T00:00Z'));
    expect(weekStart(day('2026-12-21T00:00Z'))).toBe(day('2026-12-21T00:00Z'));
    expect(weekStart(day('2027-01-03T23:00Z'))).toBe(day('2026-12-28T00:00Z'));
    expect(dayToDate(day('2026-12-21T00:00Z')).getUTCDay()).toBe(1);
  });

  it('uses the time zone the session started in', () => {
    // 23:30 UTC on Monday is 00:30 on Tuesday in Warsaw, and still Monday in New York.
    const monday = day('2026-12-21T00:00Z');
    expect(weekMinutes([s('2026-12-21T23:30Z', 25)], monday)).toEqual([0, 25, 0, 0, 0, 0, 0]);
    expect(weekMinutes([s('2026-12-21T23:30Z', 25, { utcOffsetMin: -300 })], monday)[0]).toBe(25);
  });

  it('leaves out other weeks', () => {
    const list = [s('2026-12-20T12:00Z', 90), s('2026-12-23T08:00Z', 25), s('2026-12-23T10:00Z', 50), s('2026-12-28T08:00Z', 15)];
    expect(weekMinutes(list, day('2026-12-21T00:00Z'))).toEqual([0, 0, 75, 0, 0, 0, 0]);
  });
});

describe('totals', () => {
  it('is empty without sessions', () => {
    expect(totals([])).toMatchObject({ sessions: 0, minutes: 0, bestHour: null, bestDay: null, firstWeek: null, longestSession: 0 });
  });

  it('adds up minutes, pauses, outcomes, hours and records', () => {
    const r = totals([
      s('2026-12-21T08:10Z', 25, { pausedMs: 90_000 }),
      s('2026-12-21T12:00Z', 7, { outcome: 'ended_early', pausedMs: 240_000 }),
      s('2026-12-22T08:50Z', 50),
      s('2026-12-10T19:00Z', 0, { outcome: 'interrupted' }),
    ]);
    expect(r).toMatchObject({
      sessions: 4,
      minutes: 82,
      pausedMinutes: 6,
      outcomes: { completed: 2, ended_early: 1, interrupted: 1 },
      bestHour: 9,
      longestSession: 50,
      bestDay: { day: day('2026-12-22T00:00Z'), minutes: 50 },
      firstWeek: day('2026-12-07T00:00Z'),
    });
    expect(r.hours[13]).toBe(7);
  });

  it('has no best hour or day when no full minute was done', () => {
    expect(totals([s('2026-12-21T08:10Z', 0, { outcome: 'ended_early' })])).toMatchObject({ bestHour: null, bestDay: null });
  });
});

it('adds up focus for each dragon', () => {
  const m = minutesByDragon([s('2026-12-21T08:00Z', 25), s('2026-12-21T09:00Z', 15), s('2026-12-21T10:00Z', 50, { dragonId: 'fern' })]);
  expect([...m]).toEqual([['toast', 40], ['fern', 50]]);
});

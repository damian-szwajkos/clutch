import { daytimeAt } from './daytime';

const at = (hour: number, minute = 0) => new Date(2026, 11, 29, hour, minute);

describe('time of day', () => {
  it.each([
    [0, 'night'],
    [4, 'night'],
    [5, 'morning'],
    [8, 'morning'],
    [9, 'day'],
    [16, 'day'],
    [17, 'evening'],
    [20, 'evening'],
    [21, 'night'],
    [23, 'night'],
  ] as const)('at %i:59 it is %s', (hour, daytime) => {
    expect(daytimeAt(at(hour, 59))).toBe(daytime);
  });
});

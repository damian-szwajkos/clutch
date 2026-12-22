/**
 * Statistics from finished sessions. Pure, and worked out from the sessions
 * every time: nothing here is stored.
 *
 * A session counts on the local day and hour it started, in the time zone it
 * started in, so travelling or changing the clocks doesn't move old sessions.
 */
import type { Outcome } from './outcome';

const DAY_MS = 86_400_000;

export type StatSession = {
  dragonId: string;
  startedAt: number;
  utcOffsetMin: number;
  focusMinutes: number;
  pausedMs: number;
  outcome: Outcome;
};

/** Days since 1 January 1970, on the local calendar. */
export const localDay = (ms: number, utcOffsetMin: number) => Math.floor((ms + utcOffsetMin * 60_000) / DAY_MS);

/** The Monday of a day's week. (Day 0 was a Thursday.) */
export const weekStart = (day: number) => day - ((((day + 3) % 7) + 7) % 7);

/** For showing a day: read this date in UTC. */
export const dayToDate = (day: number) => new Date(day * DAY_MS);

const localHour = (s: StatSession) => new Date(s.startedAt + s.utcOffsetMin * 60_000).getUTCHours();
const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);

/** Focus minutes for each day, Monday first. */
export function weekMinutes(sessions: readonly StatSession[], monday: number): number[] {
  const days = [0, 0, 0, 0, 0, 0, 0];
  for (const s of sessions) {
    const i = localDay(s.startedAt, s.utcOffsetMin) - monday;
    if (i >= 0 && i < 7) days[i] += s.focusMinutes;
  }
  return days;
}

export type Totals = {
  sessions: number;
  minutes: number;
  pausedMinutes: number;
  outcomes: Record<Outcome, number>;
  /** Focus minutes by the hour a session started, 0 to 23. */
  hours: number[];
  /** The hour with the most focus; the earlier one if two are equal. */
  bestHour: number | null;
  longestSession: number;
  bestDay: { day: number; minutes: number } | null;
  /** Monday of the first week with a session. */
  firstWeek: number | null;
};

export function totals(sessions: readonly StatSession[]): Totals {
  const outcomes: Record<Outcome, number> = { completed: 0, ended_early: 0, interrupted: 0 };
  const hours = Array.from({ length: 24 }, () => 0);
  const byDay = new Map<number, number>();
  for (const s of sessions) {
    outcomes[s.outcome]++;
    hours[localHour(s)] += s.focusMinutes;
    const day = localDay(s.startedAt, s.utcOffsetMin);
    byDay.set(day, (byDay.get(day) ?? 0) + s.focusMinutes);
  }
  let bestDay: Totals['bestDay'] = null;
  for (const [day, minutes] of byDay) {
    if (minutes > (bestDay?.minutes ?? 0)) bestDay = { day, minutes };
  }
  const peak = Math.max(...hours);
  return {
    sessions: sessions.length,
    minutes: sum(sessions.map((s) => s.focusMinutes)),
    pausedMinutes: Math.round(sum(sessions.map((s) => s.pausedMs)) / 60_000),
    outcomes,
    hours,
    bestHour: peak > 0 ? hours.indexOf(peak) : null,
    longestSession: sessions.reduce((m, s) => Math.max(m, s.focusMinutes), 0),
    bestDay,
    firstWeek: byDay.size ? weekStart(Math.min(...byDay.keys())) : null,
  };
}

/** Focus minutes for each dragon. Dragons without a session are missing. */
export function minutesByDragon(sessions: readonly StatSession[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const s of sessions) out.set(s.dragonId, (out.get(s.dragonId) ?? 0) + s.focusMinutes);
  return out;
}

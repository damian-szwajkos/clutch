/** The time of day in the picture behind the dragon. From the phone's clock, so it needs no location. */
export type Daytime = 'morning' | 'day' | 'evening' | 'night';

/** The hour each one starts, in the phone's own time. Before the first it is still night. */
const STARTS: readonly { at: number; daytime: Daytime }[] = [
  { at: 5, daytime: 'morning' },
  { at: 9, daytime: 'day' },
  { at: 17, daytime: 'evening' },
  { at: 21, daytime: 'night' },
];

export const DAYTIMES: readonly Daytime[] = STARTS.map((s) => s.daytime);

export function daytimeAt(now: Date): Daytime {
  const hour = now.getHours();
  return STARTS.findLast((s) => hour >= s.at)?.daytime ?? 'night';
}

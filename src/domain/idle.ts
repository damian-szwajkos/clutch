/**
 * What a dragon does while it stands there: mostly breathing, now and then a
 * wing stretch or a bit of fire. Pure, so it can be tested.
 */
export type Move = 'idle' | 'wings' | 'fire';

/** Breaths between two bigger moves, so it stays calm to look at. */
export const BREATHS = { min: 2, max: 4 } as const;
const FIRE_CHANCE = 0.45;

export type IdleState = {
  move: Move;
  /** Breaths left before the next bigger move. */
  breathsLeft: number;
};

const breaths = (random: number) => BREATHS.min + Math.floor(random * (BREATHS.max - BREATHS.min + 1));

export const startIdle = (random: number): IdleState => ({ move: 'idle', breathsLeft: breaths(random) });

/** Call when a move has played to its end. Every move starts and ends in the same pose. */
export function nextMove(s: IdleState, random: () => number): IdleState {
  if (s.move !== 'idle') return { move: 'idle', breathsLeft: breaths(random()) };
  if (s.breathsLeft > 1) return { ...s, breathsLeft: s.breathsLeft - 1 };
  const move = random() < FIRE_CHANCE ? 'fire' : 'wings';
  return { move, breathsLeft: 0 };
}

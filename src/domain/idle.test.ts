import { BREATHS, nextMove, startIdle, type IdleState, type Move } from './idle';

const play = (steps: number, random: () => number) => {
  const moves: Move[] = [];
  let s: IdleState = startIdle(random());
  for (let i = 0; i < steps; i++) {
    moves.push(s.move);
    s = nextMove(s, random);
  }
  return moves;
};

describe('idle moves', () => {
  it('breathes the least and the most number of times between bigger moves', () => {
    expect(play(4, () => 0)).toEqual(['idle', 'idle', 'fire', 'idle']);
    expect(play(6, () => 0.999)).toEqual(['idle', 'idle', 'idle', 'idle', 'wings', 'idle']);
  });

  it('never does two bigger moves in a row, and does both kinds over time', () => {
    let seed = 1;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const moves = play(500, random);
    expect(new Set(moves)).toEqual(new Set(['idle', 'wings', 'fire']));
    expect(moves.join(' ')).not.toMatch(/(wings|fire) (wings|fire)/);
    const longest = Math.max(...moves.join(' ').split(/wings|fire/).map((part) => part.trim().split(' ').filter(Boolean).length));
    expect(longest).toBeLessThanOrEqual(BREATHS.max);
  });
});

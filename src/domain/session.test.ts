import {
  canConfirmEnd,
  canPause,
  countdownRemainingMs,
  focusLeftMs,
  initialTapState,
  isPaused,
  reduceTap,
  type TapContext,
  type TapState,
} from './session';

const T0 = 1_000_000;
const EGG_A = 'AAAAAAAA';
const EGG_B = 'BBBBBBBB';
const NEW_EGG = 'NNNNNNNN';

const ctx: TapContext = {
  setupDone: true,
  findEgg: (id) =>
    id === EGG_A
      ? { dragonId: 'toast', defaultMinutes: 25 }
      : id === EGG_B
        ? { dragonId: 'pebble', defaultMinutes: 50 }
        : null,
};

const countdownA: TapState = {
  kind: 'countdown',
  lastTap: { eggId: EGG_A, at: T0 },
  eggId: EGG_A,
  dragonId: 'toast',
  minutes: 25,
  startedAt: T0,
};

const runningA: TapState = {
  kind: 'running',
  lastTap: { eggId: EGG_A, at: T0 },
  eggId: EGG_A,
  dragonId: 'toast',
  endsAt: T0 + 25 * 60_000,
  endAvailableAt: null,
  pausedUntil: null,
  pauseLeftMs: 10 * 60_000,
};

describe('tap table', () => {
  it('no session + known egg: countdown with the dragon usual length', () => {
    const r = reduceTap(initialTapState, { type: 'tap', eggId: EGG_A, at: T0 }, ctx);
    expect(r.effect).toEqual({ type: 'showCountdown', dragonId: 'toast', minutes: 25, restarted: false });
    expect(r.state).toMatchObject({ kind: 'countdown', dragonId: 'toast', minutes: 25, startedAt: T0 });
  });

  it('no session + new egg: connect it', () => {
    const r = reduceTap(initialTapState, { type: 'tap', eggId: NEW_EGG, at: T0 }, ctx);
    expect(r.effect).toEqual({ type: 'connectEgg', eggId: NEW_EGG });
    expect(r.state.kind).toBe('idle');
  });

  it('no session + new egg before setup: setup first', () => {
    const r = reduceTap(initialTapState, { type: 'tap', eggId: NEW_EGG, at: T0 }, { ...ctx, setupDone: false });
    expect(r.effect).toEqual({ type: 'setupFirst', eggId: NEW_EGG });
  });

  it('countdown + same egg within 2 s: ignored', () => {
    const r = reduceTap({ ...countdownA, lastTap: null }, { type: 'tap', eggId: EGG_A, at: T0 + 1_500 }, ctx);
    expect(r.effect).toEqual({ type: 'ignored', reason: 'too-soon' });
    expect(r.state.kind).toBe('countdown');
  });

  it('countdown + same egg after 2 s: cancel', () => {
    const r = reduceTap(countdownA, { type: 'tap', eggId: EGG_A, at: T0 + 2_500 }, ctx);
    expect(r.effect).toEqual({ type: 'countdownCancelled' });
    expect(r.state.kind).toBe('idle');
  });

  it('countdown + another egg: switch dragon and restart the countdown', () => {
    const r = reduceTap(countdownA, { type: 'tap', eggId: EGG_B, at: T0 + 3_000 }, ctx);
    expect(r.effect).toEqual({ type: 'showCountdown', dragonId: 'pebble', minutes: 50, restarted: true });
    expect(r.state).toMatchObject({ kind: 'countdown', dragonId: 'pebble', startedAt: T0 + 3_000 });
  });

  it('countdown + a new egg: drop the countdown and connect it', () => {
    const r = reduceTap(countdownA, { type: 'tap', eggId: NEW_EGG, at: T0 + 3_000 }, ctx);
    expect(r.effect).toEqual({ type: 'connectEgg', eggId: NEW_EGG });
    expect(r.state.kind).toBe('idle');
  });

  it('session running + same egg: ask "End early?" with a 60 s wait', () => {
    const at = T0 + 10 * 60_000;
    const r = reduceTap(runningA, { type: 'tap', eggId: EGG_A, at }, ctx);
    expect(r.effect).toEqual({ type: 'askEndEarly', dragonId: 'toast', availableAt: at + 60_000 });
    expect(canConfirmEnd(r.state, at + 59_999)).toBe(false);
    expect(canConfirmEnd(r.state, at + 60_000)).toBe(true);
  });

  it('session running + another egg: say who is busy, change nothing', () => {
    const r = reduceTap(runningA, { type: 'tap', eggId: EGG_B, at: T0 + 60_000 }, ctx);
    expect(r.effect).toEqual({ type: 'busy', dragonId: 'toast', endsAt: runningA.endsAt });
    expect(r.state).toMatchObject({ kind: 'running', dragonId: 'toast', endsAt: runningA.endsAt });
  });

  it('session running + a new egg: busy too', () => {
    const r = reduceTap(runningA, { type: 'tap', eggId: NEW_EGG, at: T0 + 60_000 }, ctx);
    expect(r.effect.type).toBe('busy');
  });
});

describe('one touch, one tap', () => {
  it('phone left on the egg: repeated reads within 2 s count once', () => {
    let r = reduceTap(initialTapState, { type: 'tap', eggId: EGG_A, at: T0 }, ctx);
    for (let t = 200; t < 2_000; t += 200) {
      r = reduceTap(r.state, { type: 'tap', eggId: EGG_A, at: T0 + t }, ctx);
      expect(r.effect.type).toBe('ignored');
    }
    expect(r.state.kind).toBe('countdown');
  });

  it('the debounce window slides with each read', () => {
    let r = reduceTap(initialTapState, { type: 'tap', eggId: EGG_A, at: T0 }, ctx);
    r = reduceTap(r.state, { type: 'tap', eggId: EGG_A, at: T0 + 1_900 }, ctx);
    r = reduceTap(r.state, { type: 'tap', eggId: EGG_A, at: T0 + 3_800 }, ctx);
    expect(r.effect.type).toBe('ignored');
  });
});

describe('countdown', () => {
  it('starts the session after 5 s with no more taps', () => {
    expect(reduceTap(countdownA, { type: 'countdownTick', at: T0 + 4_999 }, ctx).effect.type).toBe('none');
    const r = reduceTap(countdownA, { type: 'countdownTick', at: T0 + 5_000 }, ctx);
    expect(r.effect).toEqual({ type: 'startSession', dragonId: 'toast', minutes: 25 });
    expect(r.state).toMatchObject({ kind: 'running', endsAt: T0 + 5_000 + 25 * 60_000 });
  });

  it('picking a length restarts the countdown', () => {
    const r = reduceTap(countdownA, { type: 'chooseLength', minutes: 90, at: T0 + 4_000 }, ctx);
    expect(r.state).toMatchObject({ kind: 'countdown', minutes: 90, startedAt: T0 + 4_000 });
    expect(countdownRemainingMs(r.state, T0 + 4_000)).toBe(5_000);
    expect(reduceTap(r.state, { type: 'countdownTick', at: T0 + 5_000 }, ctx).effect.type).toBe('none');
  });

  it('"Start now" skips the wait', () => {
    const r = reduceTap(countdownA, { type: 'startNow', at: T0 + 1_000 }, ctx);
    expect(r.effect).toEqual({ type: 'startSession', dragonId: 'toast', minutes: 25 });
  });

  it('cancel goes back to idle', () => {
    const r = reduceTap(countdownA, { type: 'cancelCountdown' }, ctx);
    expect(r.state.kind).toBe('idle');
    expect(r.effect.type).toBe('countdownCancelled');
  });
});

describe('ending early', () => {
  it('the End button does nothing before the wait, ends after it', () => {
    const asked = reduceTap(runningA, { type: 'tap', eggId: EGG_A, at: T0 + 60_000 }, ctx).state;
    expect(reduceTap(asked, { type: 'confirmEnd', at: T0 + 90_000 }, ctx).effect.type).toBe('none');
    expect(reduceTap(asked, { type: 'confirmEnd', at: T0 + 120_000 }, ctx).effect).toEqual({
      type: 'endEarly',
      dragonId: 'toast',
    });
  });

  it('a second tap while asking keeps the original wait', () => {
    const first = reduceTap(runningA, { type: 'tap', eggId: EGG_A, at: T0 + 60_000 }, ctx);
    const second = reduceTap(first.state, { type: 'tap', eggId: EGG_A, at: T0 + 100_000 }, ctx);
    expect(second.effect).toEqual({ type: 'askEndEarly', dragonId: 'toast', availableAt: T0 + 120_000 });
  });

  it('dismiss closes the question', () => {
    const asked = reduceTap(runningA, { type: 'tap', eggId: EGG_A, at: T0 + 60_000 }, ctx).state;
    const r = reduceTap(asked, { type: 'dismissEnd' }, ctx);
    expect(canConfirmEnd(r.state, T0 + 999_999)).toBe(false);
  });
});

describe('pause', () => {
  const MIN = 60_000;
  const tapAt = T0 + 5 * MIN;
  const asked = reduceTap(runningA, { type: 'tap', eggId: EGG_A, at: tapAt }, ctx).state;
  const paused = reduceTap(asked, { type: 'pause', at: tapAt + 1_000 }, ctx);

  it('needs the egg first', () => {
    expect(canPause(runningA, tapAt)).toBe(false);
    expect(reduceTap(runningA, { type: 'pause', at: tapAt }, ctx).effect.type).toBe('none');
  });

  it('starts without a wait and stops the focus time', () => {
    expect(paused.effect).toEqual({ type: 'pause', dragonId: 'toast' });
    expect(isPaused(paused.state, tapAt + 2_000)).toBe(true);
    if (paused.state.kind !== 'running') throw new Error();
    const left = 20 * MIN - 1_000;
    expect(focusLeftMs(paused.state, tapAt + 1_000)).toBe(left);
    expect(focusLeftMs(paused.state, tapAt + 9 * MIN)).toBe(left);
  });

  it('the same egg continues, with the rest of the pause kept', () => {
    const r = reduceTap(paused.state, { type: 'tap', eggId: EGG_A, at: tapAt + 4 * MIN + 1_000 }, ctx);
    expect(r.effect).toEqual({ type: 'resume', dragonId: 'toast' });
    expect(r.state).toMatchObject({ pausedUntil: null, pauseLeftMs: 6 * MIN, endAvailableAt: null });
    expect(r.state).toMatchObject({ endsAt: runningA.kind === 'running' ? runningA.endsAt + 4 * MIN : 0 });
  });

  it('another egg does not continue it', () => {
    const r = reduceTap(paused.state, { type: 'tap', eggId: EGG_B, at: tapAt + MIN }, ctx);
    expect(r.effect.type).toBe('busy');
    expect(isPaused(r.state, tapAt + MIN)).toBe(true);
  });

  it('goes on by itself after 10 minutes; the egg then asks again', () => {
    const later = tapAt + 11 * MIN;
    expect(isPaused(paused.state, later)).toBe(false);
    expect(reduceTap(paused.state, { type: 'tap', eggId: EGG_A, at: later }, ctx).effect.type).toBe('askEndEarly');
  });

  it('is not offered when the pause time is used up', () => {
    const used: TapState = { ...asked, ...(asked.kind === 'running' ? { pauseLeftMs: 59_000 } : {}) } as TapState;
    expect(canPause(used, tapAt)).toBe(false);
  });
});

describe('sync with the native session', () => {
  it('native running session wins', () => {
    const r = reduceTap(
      initialTapState,
      { type: 'sync', running: { dragonId: 'toast', eggId: EGG_A, endsAt: T0, pausedUntil: null, pauseLeftMs: 0 } },
      ctx,
    );
    expect(r.state).toMatchObject({ kind: 'running', dragonId: 'toast', endsAt: T0 });
  });

  it('native says nothing runs: drop a stale running state', () => {
    expect(reduceTap(runningA, { type: 'sync', running: null }, ctx).state.kind).toBe('idle');
  });

  it('native says nothing runs: keep a countdown', () => {
    expect(reduceTap(countdownA, { type: 'sync', running: null }, ctx).state.kind).toBe('countdown');
  });
});

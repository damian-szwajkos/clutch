/**
 * The tap table as a pure state machine.
 *
 *   state + event  ->  new state + one effect
 *
 * The UI performs the effect (navigate, start a session, show a message).
 * The native layer owns the running session; `sync` tells this machine what
 * the native layer says is running.
 */
import { COUNTDOWN_SECONDS, END_EARLY_WAIT_MS, MIN_PAUSE_MS, PAUSE_LIMIT_MS, TAP_DEBOUNCE_MS } from './rules';

export type KnownEgg = { dragonId: string; defaultMinutes: number };

/** What the machine needs to know about the world, passed in so it stays pure. */
export type TapContext = {
  findEgg: (eggId: string) => KnownEgg | null;
  setupDone: boolean;
};

export type LastTap = { eggId: string; at: number } | null;

/** What the native side says is running. `endsAt` includes the rest of a running pause. */
export type RunningInfo = {
  dragonId: string;
  eggId: string | null;
  endsAt: number;
  /** When the running pause ends by itself, or null. */
  pausedUntil: number | null;
  /** Pause time this session has left. */
  pauseLeftMs: number;
};

export type TapState =
  | { kind: 'idle'; lastTap: LastTap }
  | {
      kind: 'countdown';
      lastTap: LastTap;
      eggId: string;
      dragonId: string;
      minutes: number;
      startedAt: number;
    }
  | (RunningInfo & {
      kind: 'running';
      lastTap: LastTap;
      /** Set while the "Pause or end?" question is open. Only the egg opens it. */
      endAvailableAt: number | null;
    });

export type TapEvent =
  | { type: 'tap'; eggId: string; at: number }
  | { type: 'chooseLength'; minutes: number; at: number }
  | { type: 'cancelCountdown' }
  | { type: 'countdownTick'; at: number }
  | { type: 'startNow'; at: number }
  | { type: 'confirmEnd'; at: number }
  | { type: 'pause'; at: number }
  | { type: 'dismissEnd' }
  | { type: 'sync'; running: RunningInfo | null };

export type TapEffect =
  | { type: 'none' }
  | { type: 'ignored'; reason: 'same-touch' | 'too-soon' }
  | { type: 'connectEgg'; eggId: string }
  | { type: 'setupFirst'; eggId: string }
  | { type: 'showCountdown'; dragonId: string; minutes: number; restarted: boolean }
  | { type: 'countdownCancelled' }
  | { type: 'startSession'; dragonId: string; minutes: number }
  | { type: 'askEndEarly'; dragonId: string; availableAt: number }
  | { type: 'endEarly'; dragonId: string }
  | { type: 'pause'; dragonId: string }
  | { type: 'resume'; dragonId: string }
  | { type: 'busy'; dragonId: string; endsAt: number };

export type TapResult = { state: TapState; effect: TapEffect };

export const initialTapState: TapState = { kind: 'idle', lastTap: null };

const COUNTDOWN_MS = COUNTDOWN_SECONDS * 1000;

export function countdownRemainingMs(state: TapState, now: number): number {
  if (state.kind !== 'countdown') return 0;
  return Math.max(0, state.startedAt + COUNTDOWN_MS - now);
}

/** The "End" button works only after the wait. */
export function canConfirmEnd(state: TapState, now: number): boolean {
  return state.kind === 'running' && state.endAvailableAt !== null && now >= state.endAvailableAt;
}

export function isPaused(state: TapState, now: number): boolean {
  return state.kind === 'running' && state.pausedUntil !== null && now < state.pausedUntil;
}

/** Pausing needs the egg, like ending, but no wait. */
export function canPause(state: TapState, now: number): boolean {
  return (
    state.kind === 'running' &&
    state.endAvailableAt !== null &&
    !isPaused(state, now) &&
    state.pauseLeftMs >= MIN_PAUSE_MS
  );
}

/** Focus time left. It stands still during a pause. */
export function focusLeftMs(running: Pick<RunningInfo, 'endsAt' | 'pausedUntil'>, now: number): number {
  return Math.max(0, running.endsAt - Math.max(now, running.pausedUntil ?? 0));
}

export function reduceTap(state: TapState, event: TapEvent, ctx: TapContext): TapResult {
  switch (event.type) {
    case 'tap':
      return onTap(state, event.eggId, event.at, ctx);

    case 'chooseLength':
      if (state.kind !== 'countdown') return same(state);
      // Picking a length restarts the countdown.
      return {
        state: { ...state, minutes: event.minutes, startedAt: event.at },
        effect: { type: 'showCountdown', dragonId: state.dragonId, minutes: event.minutes, restarted: true },
      };

    case 'cancelCountdown':
      if (state.kind !== 'countdown') return same(state);
      return { state: { kind: 'idle', lastTap: state.lastTap }, effect: { type: 'countdownCancelled' } };

    case 'countdownTick':
      if (state.kind !== 'countdown' || event.at - state.startedAt < COUNTDOWN_MS) return same(state);
      return start(state, event.at);

    case 'startNow':
      if (state.kind !== 'countdown') return same(state);
      return start(state, event.at);

    case 'confirmEnd':
      if (!canConfirmEnd(state, event.at) || state.kind !== 'running') return same(state);
      return {
        state: { ...state, endAvailableAt: null },
        effect: { type: 'endEarly', dragonId: state.dragonId },
      };

    case 'pause':
      if (!canPause(state, event.at) || state.kind !== 'running') return same(state);
      return {
        state: {
          ...state,
          endAvailableAt: null,
          pausedUntil: event.at + state.pauseLeftMs,
          endsAt: state.endsAt + state.pauseLeftMs,
        },
        effect: { type: 'pause', dragonId: state.dragonId },
      };

    case 'dismissEnd':
      if (state.kind !== 'running') return same(state);
      return { state: { ...state, endAvailableAt: null }, effect: { type: 'none' } };

    case 'sync': {
      const r = event.running;
      if (!r) {
        // Native says nothing runs. Keep a countdown; drop a stale "running".
        return state.kind === 'running' ? same({ kind: 'idle', lastTap: state.lastTap }) : same(state);
      }
      const endAvailableAt =
        state.kind === 'running' && state.dragonId === r.dragonId ? state.endAvailableAt : null;
      return same({ kind: 'running', lastTap: state.lastTap, ...r, endAvailableAt });
    }
  }
}

function onTap(state: TapState, eggId: string, at: number, ctx: TapContext): TapResult {
  const lastTap = { eggId, at };
  // One long touch can be read many times: ignore the same egg inside the
  // window, and let every read extend it, so a phone resting on the egg counts once.
  if (state.lastTap && state.lastTap.eggId === eggId && at - state.lastTap.at < TAP_DEBOUNCE_MS) {
    return { state: { ...state, lastTap }, effect: { type: 'ignored', reason: 'same-touch' } };
  }
  const known = ctx.findEgg(eggId);

  switch (state.kind) {
    case 'idle':
      if (!known) {
        return {
          state: { kind: 'idle', lastTap },
          effect: ctx.setupDone ? { type: 'connectEgg', eggId } : { type: 'setupFirst', eggId },
        };
      }
      return countdown(lastTap, eggId, known, at, false);

    case 'countdown':
      if (state.eggId === eggId) {
        // Same egg: ignore for 2 seconds after the countdown began, then cancel.
        if (at - state.startedAt < TAP_DEBOUNCE_MS) {
          return { state: { ...state, lastTap }, effect: { type: 'ignored', reason: 'too-soon' } };
        }
        return { state: { kind: 'idle', lastTap }, effect: { type: 'countdownCancelled' } };
      }
      if (!known) {
        // A new egg during a countdown: drop the countdown and connect it.
        return {
          state: { kind: 'idle', lastTap },
          effect: ctx.setupDone ? { type: 'connectEgg', eggId } : { type: 'setupFirst', eggId },
        };
      }
      // Another known egg: switch to that dragon and restart.
      return countdown(lastTap, eggId, known, at, true);

    case 'running': {
      const sameDragon = known ? known.dragonId === state.dragonId : state.eggId === eggId;
      if (sameDragon && state.pausedUntil !== null && at < state.pausedUntil) {
        // Paused: the egg continues the session.
        const pauseLeftMs = state.pausedUntil - at;
        return {
          state: { ...state, lastTap, endAvailableAt: null, pausedUntil: null, pauseLeftMs, endsAt: state.endsAt - pauseLeftMs },
          effect: { type: 'resume', dragonId: state.dragonId },
        };
      }
      if (sameDragon) {
        const availableAt = state.endAvailableAt ?? at + END_EARLY_WAIT_MS;
        return {
          state: { ...state, lastTap, endAvailableAt: availableAt },
          effect: { type: 'askEndEarly', dragonId: state.dragonId, availableAt },
        };
      }
      // Another egg (known or new): say who is busy, change nothing.
      return {
        state: { ...state, lastTap },
        effect: { type: 'busy', dragonId: state.dragonId, endsAt: state.endsAt },
      };
    }
  }
}

function countdown(lastTap: LastTap, eggId: string, known: KnownEgg, at: number, restarted: boolean): TapResult {
  return {
    state: {
      kind: 'countdown',
      lastTap,
      eggId,
      dragonId: known.dragonId,
      minutes: known.defaultMinutes,
      startedAt: at,
    },
    effect: { type: 'showCountdown', dragonId: known.dragonId, minutes: known.defaultMinutes, restarted },
  };
}

function start(state: Extract<TapState, { kind: 'countdown' }>, at: number): TapResult {
  return {
    state: {
      kind: 'running',
      lastTap: state.lastTap,
      eggId: state.eggId,
      dragonId: state.dragonId,
      endsAt: at + state.minutes * 60_000,
      pausedUntil: null,
      pauseLeftMs: PAUSE_LIMIT_MS,
      endAvailableAt: null,
    },
    effect: { type: 'startSession', dragonId: state.dragonId, minutes: state.minutes },
  };
}

const same = (state: TapState): TapResult => ({ state, effect: { type: 'none' } });

import { applyXp, xpForOutcome } from './outcome';
import { levelForXp, stageForLevel, cracksForXp } from './progress';
import {
  celebrationFor,
  eggProgress,
  focusBlocks,
  HATCH_XP,
  levelProgress,
  minutesToNextStage,
  pickSex,
  pronoun,
} from './rules';
import { encodeEggPayload, ndefMessageSize, newEggId, NTAG213_BYTES, parseEggPayload } from './egg';

const KINDS = ['ember', 'moss', 'frost'];

describe('test cases from the brief', () => {
  it('ended after 17 min 59 s of 25: 170 XP', () => {
    expect(xpForOutcome('ended_early', 17 * 60_000 + 59_000, 25)).toBe(170);
  });

  it('990 XP, then one more minute: 1,000 XP, level 5, hatch', () => {
    const r = applyXp({ xp: 990, sex: null }, xpForOutcome('ended_early', 61_000, 25), 0.2);
    expect(r.xp).toBe(1_000);
    expect(levelForXp(r.xp)).toBe(5);
    expect(r.hatchedNow).toBe(true);
    expect(r.celebration).toEqual({ kind: 'hatch' });
    expect(r.sex).toBe('m');
  });

  it('a 90-minute session on a new egg: 900 XP, level 4, three cracks, still an egg', () => {
    const r = applyXp({ xp: 0, sex: null }, xpForOutcome('completed', 90 * 60_000, 90), 0.9);
    expect(r.xp).toBe(900);
    expect(levelForXp(r.xp)).toBe(4);
    expect(cracksForXp(r.xp)).toBe(3);
    expect(stageForLevel(levelForXp(r.xp))).toBe('egg');
    expect(r.sex).toBeNull();
    expect(r.celebration.kind).toBe('none');
  });

  it('interrupted: full minutes up to the last heartbeat', () => {
    expect(xpForOutcome('interrupted', 12 * 60_000, 25)).toBe(120);
  });

  it('a clock moved forward cannot create XP: completed is capped at planned', () => {
    expect(xpForOutcome('completed', 10 * 60 * 60_000, 25)).toBe(250);
    expect(xpForOutcome('ended_early', 10 * 60 * 60_000, 25)).toBe(250);
  });

  it('once hatched, the sex never changes', () => {
    const r = applyXp({ xp: 1_200, sex: 'f' }, 500, 0.0, 'm');
    expect(r.sex).toBe('f');
    expect(r.hatchedNow).toBe(false);
  });

  it('an unknown or broken tag gets a reason, not a crash', () => {
    expect(parseEggPayload('', KINDS)).toEqual({ ok: false, reason: 'malformed' });
    expect(parseEggPayload('hello world', KINDS)).toEqual({ ok: false, reason: 'malformed' });
    expect(parseEggPayload('2|ember|K7Q2M9XD|sig', KINDS)).toEqual({ ok: false, reason: 'unsupported-version' });
    expect(parseEggPayload('1|night|K7Q2M9XD', KINDS)).toEqual({ ok: false, reason: 'unknown-kind' });
    expect(parseEggPayload('1|ember|k7q2', KINDS)).toEqual({ ok: false, reason: 'malformed' });
  });
});

describe('egg tag', () => {
  it('round-trips', () => {
    const payload = encodeEggPayload('ember', 'K7Q2M9XD');
    expect(payload).toBe('1|ember|K7Q2M9XD');
    expect(parseEggPayload(payload, KINDS)).toEqual({
      ok: true,
      egg: { version: 1, kind: 'ember', eggId: 'K7Q2M9XD' },
    });
  });

  it('new ids use the readable alphabet', () => {
    const id = newEggId(new Uint8Array([0, 1, 31, 32, 200, 255, 18, 7]));
    expect(id).toMatch(/^[0-9A-HJKMNP-TV-Z]{8}$/);
  });

  it('fits on an NTAG213', () => {
    const size = ndefMessageSize(encodeEggPayload('frost', 'ZZZZZZZZ'), 'app.clutch.focus');
    expect(size).toBeLessThanOrEqual(NTAG213_BYTES);
  });
});

describe('screens helpers', () => {
  it('focus blocks: per minute, per 2 for 50, per 5 for 90', () => {
    expect(focusBlocks(15)).toEqual({ count: 15, minutesPerBlock: 1 });
    expect(focusBlocks(25)).toEqual({ count: 25, minutesPerBlock: 1 });
    expect(focusBlocks(50)).toEqual({ count: 25, minutesPerBlock: 2 });
    expect(focusBlocks(90)).toEqual({ count: 18, minutesPerBlock: 5 });
  });

  it('egg progress and cracks', () => {
    expect(eggProgress(500)).toMatchObject({ xp: 500, of: HATCH_XP, cracks: 2 });
    expect(eggProgress(4_000)).toMatchObject({ xp: 1_000, cracks: 3, fraction: 1 });
  });

  it('level progress inside a level', () => {
    expect(levelProgress(1_150)).toMatchObject({ level: 5, from: 1_000, to: 1_500, into: 150 });
  });

  it('minutes to the next stage', () => {
    expect(minutesToNextStage(0)).toBe(100);
    expect(minutesToNextStage(4_400)).toBe(10);
    expect(minutesToNextStage(43_500)).toBeNull();
  });

  it('several levels in one session: one celebration for the final stage', () => {
    expect(celebrationFor(4_400, 10_600)).toEqual({ kind: 'evolve', stage: 'cindrake' });
    expect(celebrationFor(1_000, 1_400)).toEqual({ kind: 'none' });
    expect(celebrationFor(43_000, 43_500)).toEqual({ kind: 'evolve', stage: 'highwyrm' });
  });

  it('sex is 50/50 and pronouns follow it', () => {
    expect(pickSex(0.49)).toBe('m');
    expect(pickSex(0.5)).toBe('f');
    expect(pronoun(null)).toBe('it');
    expect(pronoun('m', 'object')).toBe('him');
    expect(pronoun('f', 'possessive')).toBe('her');
  });
});

import {
  backupFileName,
  parseBackup,
  planRestore,
  serializeBackup,
  type Backup,
  type BackupDragon,
  type BackupSession,
  type LocalState,
  type RestoreContext,
} from './backup';
import { HATCH_XP } from './rules';

const KINDS = ['ember', 'moss', 'frost'];

const dragon = (over: Partial<BackupDragon> = {}): BackupDragon => ({
  id: 'd1',
  egg_id: 'EGG00001',
  kind: 'ember',
  sex: null,
  name: 'Pip',
  xp: 0,
  default_minutes: 50,
  session_type: 'work',
  block_list_id: null,
  created_at: 1_000,
  hatched_at: null,
  ...over,
});

const session = (over: Partial<BackupSession> = {}): BackupSession => ({
  id: 's1',
  dragon_id: 'd1',
  planned_minutes: 25,
  started_at: 10_000,
  utc_offset_min: 60,
  ended_at: 10_000 + 25 * 60_000,
  outcome: 'completed',
  xp_awarded: 250,
  seen_at: 20_000,
  ...over,
});

const backup = (over: Partial<Backup> = {}): Backup => ({
  app: 'clutch',
  format: 1,
  exportedAt: 50_000,
  platform: 'android',
  dragons: [dragon({ xp: 500 })],
  sessions: [session(), session({ id: 's2', ended_at: 30_000 })],
  blockLists: [{ id: 'default', name: 'Default', apps: ['com.example.feed'] }],
  currentDragonId: 'd1',
  shortcutKey: 'secret',
  ...over,
});

const emptyPhone = (over: Partial<LocalState> = {}): LocalState => ({
  platform: 'android',
  dragons: [],
  sessionCounts: {},
  sessionIds: new Set(),
  blockListIds: new Set(['default']),
  currentDragonId: null,
  shortcutKey: null,
  focusTypes: [],
  ...over,
});

let ids = 0;
const ctx = (over: Partial<RestoreContext> = {}): RestoreContext => ({
  now: 99_000,
  newId: () => `new-${++ids}`,
  random: 0.2,
  ...over,
});

describe('backup file', () => {
  it('reads back what it writes', () => {
    const b = backup();
    expect(parseBackup(serializeBackup(b), KINDS)).toEqual({ ok: true, backup: b });
  });

  it('names the file by date', () => {
    expect(backupFileName(new Date(2026, 11, 21, 9).getTime())).toBe('clutch-backup-2026-12-21.json');
  });

  it.each([
    ['not json', '{oops', 'not-json'],
    ['another app', JSON.stringify({ app: 'other', format: 1 }), 'not-clutch'],
    ['a newer app', JSON.stringify({ ...backup(), format: 2 }), 'newer-format'],
    ['negative xp', JSON.stringify(backup({ dragons: [dragon({ xp: -5 })] })), 'invalid'],
    ['a bad outcome', JSON.stringify(backup({ sessions: [session({ outcome: 'won' as never })] })), 'invalid'],
    ['a session without its dragon', JSON.stringify(backup({ sessions: [session({ dragon_id: 'x' })] })), 'invalid'],
    [
      'two dragons on one egg',
      JSON.stringify(backup({ dragons: [dragon(), dragon({ id: 'd2' })], sessions: [] })),
      'invalid',
    ],
    ['a kind this app lacks', JSON.stringify(backup({ dragons: [dragon({ kind: 'night' })] })), 'unknown-kind'],
  ])('rejects %s', (_, text, reason) => {
    expect(parseBackup(text, KINDS)).toEqual({ ok: false, reason });
  });
});

describe('restoring on an empty phone', () => {
  const plan = planRestore(emptyPhone(), backup(), ctx());

  it('adds the dragon with the XP its sessions earned', () => {
    expect(plan.insertDragons).toEqual([dragon({ xp: 500 })]);
    expect(plan.summary).toEqual({ newDragons: 1, mergedDragons: 0, newSessions: 2, xpAdded: 500 });
  });

  it('adds sessions as seen, so no old celebrations show', () => {
    const p = planRestore(emptyPhone(), backup({ sessions: [session({ seen_at: null })] }), ctx());
    expect(p.insertSessions[0].seen_at).toBe(99_000);
  });

  it('restores the dragon in the nest and the Shortcuts key', () => {
    expect(plan.setCurrentDragonId).toBe('d1');
    expect(plan.setShortcutKey).toBe('secret');
  });

  it('keeps the existing default list and adds its apps', () => {
    expect(plan.insertBlockLists).toEqual([]);
    expect(plan.insertBlockListApps).toEqual([{ block_list_id: 'default', package_name: 'com.example.feed' }]);
  });

  it('skips Android apps on an iPhone', () => {
    const p = planRestore(emptyPhone({ platform: 'ios' }), backup(), ctx());
    expect(p.insertBlockListApps).toEqual([]);
  });

  it('does not trust XP the sessions do not explain', () => {
    const p = planRestore(emptyPhone(), backup({ dragons: [dragon({ xp: 99_999 })], sessions: [session()] }), ctx());
    expect(p.insertDragons[0].xp).toBe(250);
  });

  it('gives a hatched dragon a sex if the file has none', () => {
    const p = planRestore(
      emptyPhone(),
      backup({ sessions: [session({ xp_awarded: HATCH_XP })], dragons: [dragon({ sex: null })] }),
      ctx({ random: 0.9 }),
    );
    expect(p.insertDragons[0]).toMatchObject({ xp: HATCH_XP, sex: 'f', hatched_at: 99_000 });
  });
});

describe('restoring onto a phone that already knows the egg', () => {
  it('merges into the phone dragon, adding only new sessions', () => {
    const local = dragon({ id: 'L1', xp: 250, name: null, default_minutes: 25, session_type: null });
    const p = planRestore(
      emptyPhone({ dragons: [local], sessionCounts: { L1: 1 }, sessionIds: new Set(['s1']) }),
      backup(),
      ctx(),
    );
    expect(p.insertDragons).toEqual([]);
    expect(p.insertSessions.map((s) => [s.id, s.dragon_id])).toEqual([['s2', 'L1']]);
    // The phone's own usual session wins because it has history here.
    expect(p.updateDragons).toEqual([
      expect.objectContaining({ id: 'L1', xp: 500, name: 'Pip', default_minutes: 25, session_type: null }),
    ]);
    expect(p.summary).toMatchObject({ mergedDragons: 1, newSessions: 1, xpAdded: 250 });
  });

  it('takes the usual session from the backup for a freshly connected egg', () => {
    const local = dragon({ id: 'L1', xp: 0, name: null, default_minutes: 25, session_type: null });
    const p = planRestore(emptyPhone({ dragons: [local] }), backup(), ctx());
    expect(p.updateDragons[0]).toMatchObject({ xp: 500, default_minutes: 50, session_type: 'work' });
  });

  it('hatches a merged egg that crosses the line, keeping the backup sex', () => {
    const local = dragon({ id: 'L1', xp: HATCH_XP - 100 });
    const p = planRestore(
      emptyPhone({ dragons: [local], sessionCounts: { L1: 3 } }),
      backup({
        dragons: [dragon({ sex: 'm', hatched_at: 40_000 })],
        sessions: [session({ xp_awarded: 100 })],
      }),
      ctx({ random: 0.9 }),
    );
    expect(p.updateDragons[0]).toMatchObject({ xp: HATCH_XP, sex: 'm', hatched_at: 40_000 });
  });

  it('changes nothing the second time', () => {
    const b = backup();
    const first = planRestore(emptyPhone(), b, ctx());
    const after = emptyPhone({
      dragons: first.insertDragons,
      sessionCounts: { d1: 2 },
      sessionIds: new Set(first.insertSessions.map((s) => s.id)),
      currentDragonId: 'd1',
      shortcutKey: 'secret',
    });
    const second = planRestore(after, b, ctx());
    expect(second.insertDragons).toEqual([]);
    expect(second.updateDragons).toEqual([]);
    expect(second.insertSessions).toEqual([]);
    expect(second.setCurrentDragonId).toBeNull();
    expect(second.setShortcutKey).toBeNull();
    expect(second.summary.xpAdded).toBe(0);
  });

  it('keeps the phone dragon in the nest and its Shortcuts key', () => {
    const p = planRestore(emptyPhone({ currentDragonId: 'X', shortcutKey: 'mine' }), backup(), ctx());
    expect(p.setCurrentDragonId).toBeNull();
    expect(p.setShortcutKey).toBeNull();
  });
});

describe('ids', () => {
  it('gives a new id when another egg already uses the dragon id', () => {
    const other = dragon({ id: 'd1', egg_id: 'OTHER000' });
    const p = planRestore(emptyPhone({ dragons: [other], sessionCounts: { d1: 0 } }), backup(), ctx());
    const id = p.insertDragons[0].id;
    expect(id).not.toBe('d1');
    expect(p.insertSessions.every((s) => s.dragon_id === id)).toBe(true);
    expect(p.setCurrentDragonId).toBe(id);
  });

  it("moves a dragon's own block list to the phone dragon id", () => {
    const local = dragon({ id: 'L1' });
    const p = planRestore(
      emptyPhone({ dragons: [local] }),
      backup({
        dragons: [dragon({ block_list_id: 'dragon-d1' })],
        blockLists: [{ id: 'dragon-d1', name: 'Pip', apps: ['com.example.game'] }],
      }),
      ctx(),
    );
    expect(p.insertBlockLists).toEqual([{ id: 'dragon-L1', name: 'Pip' }]);
    expect(p.insertBlockListApps).toEqual([{ block_list_id: 'dragon-L1', package_name: 'com.example.game' }]);
    expect(p.updateDragons[0].block_list_id).toBe('dragon-L1');
  });
});

describe('focus types the user made', () => {
  it('adds the ones from the file to those on the phone, once', () => {
    const file = backup({ focusTypes: ['Guitar', 'gym'] });
    const parsed = parseBackup(serializeBackup(file), KINDS);
    if (!parsed.ok) throw new Error(parsed.reason);
    expect(planRestore(emptyPhone({ focusTypes: ['Gym'] }), parsed.backup, ctx()).setFocusTypes).toEqual(['Gym', 'Guitar']);
    expect(planRestore(emptyPhone({ focusTypes: ['Gym', 'Guitar'] }), parsed.backup, ctx()).setFocusTypes).toBeNull();
  });

  it('still reads files from before, and refuses a broken list', () => {
    expect(planRestore(emptyPhone(), backup(), ctx()).setFocusTypes).toBeNull();
    expect(parseBackup(JSON.stringify({ ...backup(), focusTypes: [7] }), KINDS).ok).toBe(false);
  });
});

describe('focus and pause time', () => {
  it('keeps them, and works them out for files from before', () => {
    const file = backup({ sessions: [session({ xp_awarded: 70 }), session({ id: 's2', focus_minutes: 25, paused_ms: 90_000 })] });
    const parsed = parseBackup(serializeBackup(file), KINDS);
    if (!parsed.ok) throw new Error(parsed.reason);
    const plan = planRestore(emptyPhone(), parsed.backup, ctx());
    expect(plan.insertSessions.map((x) => [x.focus_minutes, x.paused_ms])).toEqual([[7, 0], [25, 90_000]]);
  });

  it('refuses broken values', () => {
    expect(parseBackup(serializeBackup(backup({ sessions: [session({ paused_ms: -1 })] })), KINDS).ok).toBe(false);
  });
});

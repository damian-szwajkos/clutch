import { DatabaseSync } from 'node:sqlite';
import { isUnsent, toCloudDragon, toCloudSession } from '@/domain/sync';
import { MIGRATIONS } from './schema';

type Row = Record<string, any>;

/** A phone that used the first version, brought up to date. */
function upgraded() {
  const db = new DatabaseSync(':memory:');
  db.exec(MIGRATIONS[0]);
  db.exec(`
    INSERT INTO dragon (id, egg_id, kind, xp, created_at) VALUES ('d1', 'EGG00001', 'ember', 320, 1000);
    INSERT INTO session (id, dragon_id, planned_minutes, started_at, utc_offset_min, ended_at, outcome, xp_awarded)
      VALUES ('s1', 'd1', 25, 2000, 60, 3000, 'completed', 250), ('s2', 'd1', 25, 4000, 60, 5000, 'ended_early', 70);
  `);
  for (const sql of MIGRATIONS.slice(1)) db.exec(sql);
  const dragon = () => db.prepare('SELECT * FROM dragon').get() as Row;
  return { db, dragon };
}

describe('upgrading the database', () => {
  it('keeps old sessions and works out their focus minutes', () => {
    const { db, dragon } = upgraded();
    const rows = db.prepare('SELECT id, focus_minutes, paused_ms, synced_at FROM session ORDER BY id').all() as Row[];
    expect(rows.map((r) => ({ ...r }))).toEqual([
      { id: 's1', focus_minutes: 25, paused_ms: 0, synced_at: null },
      { id: 's2', focus_minutes: 7, paused_ms: 0, synced_at: null },
    ]);
    expect(dragon()).toMatchObject({ xp: 320, updated_at: 1000, synced_at: null });
  });

  it('notes when a dragon changes, but not for XP, blocked apps or the same value', () => {
    const { db, dragon } = upgraded();
    db.exec("UPDATE dragon SET synced_at = 2000, xp = 500, sex = NULL, block_list_id = 'default'");
    expect(isUnsent(dragon() as any)).toBe(false);
    const before = Date.now();
    db.exec("UPDATE dragon SET name = 'Toast'");
    expect(Math.abs(dragon().updated_at - before)).toBeLessThan(5_000);
    expect(isUnsent(dragon() as any)).toBe(true);
  });

  it('never offers blocked apps or a separate XP total to a server', () => {
    const { db, dragon } = upgraded();
    const d = toCloudDragon(dragon() as any);
    expect(Object.keys(d)).not.toEqual(expect.arrayContaining(['block_list_id']));
    expect(d).not.toHaveProperty('xp');
    expect(toCloudSession(db.prepare('SELECT * FROM session').get() as any)).toMatchObject({ id: 's1', focus_minutes: 25 });
  });
});

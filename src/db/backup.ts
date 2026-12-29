import * as Crypto from 'expo-crypto';

import {
  BACKUP_APP,
  BACKUP_FORMAT,
  planRestore,
  type Backup,
  type BackupDragon,
  type BackupPlatform,
  type BackupSession,
  type RestorePlan,
} from '@/domain/backup';
import { parseFocusTypes } from '@/domain/focusTypes';
import { getDb } from './client';

type Txn = Parameters<Parameters<Awaited<ReturnType<typeof getDb>>['withExclusiveTransactionAsync']>[0]>[0];

async function settingIn(db: Pick<Txn, 'getFirstAsync'>, key: string): Promise<string | null> {
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM app_setting WHERE key = ?', key);
  return row?.value ?? null;
}

/** Everything worth keeping, read in one transaction so the copy is consistent. */
export async function exportBackup(platform: BackupPlatform, now = Date.now()): Promise<Backup> {
  const db = await getDb();
  let backup: Backup | null = null;
  await db.withExclusiveTransactionAsync(async (txn) => {
    const dragons = await txn.getAllAsync<BackupDragon>(`SELECT id, egg_id, kind, sex, name, xp, default_minutes, session_type, block_list_id, created_at, hatched_at
       FROM dragon ORDER BY created_at`);
    const sessions = await txn.getAllAsync<BackupSession>(`SELECT id, dragon_id, planned_minutes, started_at, utc_offset_min, ended_at, outcome, xp_awarded, seen_at,
              focus_minutes, paused_ms
       FROM session ORDER BY started_at`);
    const lists = await txn.getAllAsync<{ id: string; name: string }>('SELECT id, name FROM block_list ORDER BY id');
    const apps = await txn.getAllAsync<{ block_list_id: string; package_name: string }>(
      'SELECT block_list_id, package_name FROM block_list_app ORDER BY package_name',
    );
    backup = {
      app: BACKUP_APP,
      format: BACKUP_FORMAT,
      exportedAt: now,
      platform,
      dragons,
      sessions,
      blockLists: lists.map((l) => ({
        id: l.id,
        name: l.name,
        apps: apps.filter((a) => a.block_list_id === l.id).map((a) => a.package_name),
      })),
      currentDragonId: await settingIn(txn, 'current_dragon_id'),
      shortcutKey: await settingIn(txn, 'shortcut_key'),
      focusTypes: parseFocusTypes(await settingIn(txn, 'focus_types')),
    };
  });
  return backup!;
}

/**
 * Merge a backup into this phone in one transaction: all of it or none.
 * Safe to run twice (see src/domain/backup.ts).
 */
export async function restoreBackup(
  backup: Backup,
  platform: BackupPlatform,
  now = Date.now(),
): Promise<RestorePlan['summary']> {
  const db = await getDb();
  let summary: RestorePlan['summary'] | null = null;
  await db.withExclusiveTransactionAsync(async (txn) => {
    const dragons = await txn.getAllAsync<BackupDragon>('SELECT * FROM dragon');
    const counts = await txn.getAllAsync<{ dragon_id: string; n: number }>(
      'SELECT dragon_id, COUNT(*) AS n FROM session GROUP BY dragon_id',
    );
    const sessionIds = await txn.getAllAsync<{ id: string }>('SELECT id FROM session');
    const listIds = await txn.getAllAsync<{ id: string }>('SELECT id FROM block_list');

    const plan = planRestore(
      {
        platform,
        dragons,
        sessionCounts: Object.fromEntries(counts.map((c) => [c.dragon_id, c.n])),
        sessionIds: new Set(sessionIds.map((s) => s.id)),
        blockListIds: new Set(listIds.map((l) => l.id)),
        currentDragonId: await settingIn(txn, 'current_dragon_id'),
        shortcutKey: await settingIn(txn, 'shortcut_key'),
        focusTypes: parseFocusTypes(await settingIn(txn, 'focus_types')),
      },
      backup,
      { now, newId: () => Crypto.randomUUID(), random: Math.random() },
    );

    for (const l of plan.insertBlockLists) {
      await txn.runAsync('INSERT INTO block_list (id, name) VALUES (?, ?)', l.id, l.name);
    }
    for (const a of plan.insertBlockListApps) {
      await txn.runAsync(
        'INSERT OR IGNORE INTO block_list_app (block_list_id, package_name) VALUES (?, ?)',
        a.block_list_id,
        a.package_name,
      );
    }
    for (const d of plan.insertDragons) {
      await txn.runAsync(
        `INSERT INTO dragon (id, egg_id, kind, sex, name, xp, default_minutes, session_type, block_list_id, created_at, hatched_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        d.id,
        d.egg_id,
        d.kind,
        d.sex,
        d.name,
        d.xp,
        d.default_minutes,
        d.session_type,
        d.block_list_id,
        d.created_at,
        d.hatched_at,
        // An old file must not look newer than changes made since.
        d.created_at,
      );
    }
    for (const d of plan.updateDragons) {
      await txn.runAsync(
        `UPDATE dragon SET xp = ?, sex = ?, name = ?, hatched_at = ?, default_minutes = ?, session_type = ?, block_list_id = ?
         WHERE id = ?`,
        d.xp,
        d.sex,
        d.name,
        d.hatched_at,
        d.default_minutes,
        d.session_type,
        d.block_list_id,
        d.id,
      );
    }
    for (const s of plan.insertSessions) {
      await txn.runAsync(
        `INSERT INTO session (id, dragon_id, planned_minutes, started_at, utc_offset_min, ended_at, outcome, xp_awarded, seen_at, focus_minutes, paused_ms)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        s.id,
        s.dragon_id,
        s.planned_minutes,
        s.started_at,
        s.utc_offset_min,
        s.ended_at,
        s.outcome,
        s.xp_awarded,
        s.seen_at,
        s.focus_minutes,
        s.paused_ms,
      );
    }
    if (plan.setCurrentDragonId) {
      await txn.runAsync(
        "INSERT OR REPLACE INTO app_setting (key, value) VALUES ('current_dragon_id', ?)",
        plan.setCurrentDragonId,
      );
    }
    if (plan.setShortcutKey) {
      await txn.runAsync("INSERT OR REPLACE INTO app_setting (key, value) VALUES ('shortcut_key', ?)", plan.setShortcutKey);
    }
    if (plan.setFocusTypes) {
      await txn.runAsync(
        "INSERT OR REPLACE INTO app_setting (key, value) VALUES ('focus_types', ?)",
        JSON.stringify(plan.setFocusTypes),
      );
    }
    summary = plan.summary;
  });
  return summary!;
}

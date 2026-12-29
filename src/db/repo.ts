import * as Crypto from 'expo-crypto';

import { applyXp, focusMinutesFor, xpForOutcome, type Outcome } from '@/domain/outcome';
import { ownFocusTypes, parseFocusTypes, sameFocusType } from '@/domain/focusTypes';
import { DEFAULT_MINUTES, type Sex } from '@/domain/rules';
import type { StatSession } from '@/domain/stats';
import { isUnsent, toCloudDragon, toCloudSession, type CloudChanges } from '@/domain/sync';
import { getDb } from './client';
import { DEFAULT_BLOCK_LIST_ID } from './schema';

export type Dragon = {
  id: string;
  eggId: string;
  kind: string;
  sex: Sex | null;
  name: string | null;
  xp: number;
  defaultMinutes: number;
  /** A built-in type, or the words of one the user made. Null means anything. */
  sessionType: string | null;
  blockListId: string | null;
  createdAt: number;
  hatchedAt: number | null;
};

type DragonRow = {
  id: string;
  egg_id: string;
  kind: string;
  sex: Sex | null;
  name: string | null;
  xp: number;
  default_minutes: number;
  session_type: string | null;
  block_list_id: string | null;
  created_at: number;
  hatched_at: number | null;
  updated_at: number;
  synced_at: number | null;
};

const toDragon = (r: DragonRow): Dragon => ({
  id: r.id,
  eggId: r.egg_id,
  kind: r.kind,
  sex: r.sex,
  name: r.name,
  xp: r.xp,
  defaultMinutes: r.default_minutes,
  sessionType: r.session_type,
  blockListId: r.block_list_id,
  createdAt: r.created_at,
  hatchedAt: r.hatched_at,
});

export type SessionRow = {
  id: string;
  dragon_id: string;
  planned_minutes: number;
  started_at: number;
  utc_offset_min: number;
  ended_at: number;
  outcome: Outcome;
  xp_awarded: number;
  seen_at: number | null;
  focus_minutes: number;
  paused_ms: number;
  synced_at: number | null;
};

/** What the native side hands over when a session ends. */
export type FinishedInput = {
  id: string;
  dragonId: string;
  plannedMinutes: number;
  startedAt: number;
  endedAt: number;
  elapsedMs: number;
  pausedMs: number;
  outcome: Outcome;
};

// ---------- dragons ----------

export async function listDragons(): Promise<Dragon[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<DragonRow>('SELECT * FROM dragon ORDER BY created_at');
  return rows.map(toDragon);
}

export async function getDragon(id: string): Promise<Dragon | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<DragonRow>('SELECT * FROM dragon WHERE id = ?', id);
  return row ? toDragon(row) : null;
}

/** Connect a new egg: a new dragon at level 1. Connecting the same egg twice is a no-op. */
export async function connectEgg(eggId: string, kind: string, now = Date.now()): Promise<Dragon> {
  const db = await getDb();
  const id = Crypto.randomUUID();
  await db.runAsync(
    'INSERT OR IGNORE INTO dragon (id, egg_id, kind, default_minutes, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
    id,
    eggId,
    kind,
    DEFAULT_MINUTES,
    now,
    now,
  );
  const row = await db.getFirstAsync<DragonRow>('SELECT * FROM dragon WHERE egg_id = ?', eggId);
  return toDragon(row!);
}

export type DragonPatch = Partial<Pick<Dragon, 'name' | 'defaultMinutes' | 'sessionType' | 'blockListId'>>;

export async function updateDragon(id: string, patch: DragonPatch) {
  const db = await getDb();
  const cols: string[] = [];
  const vals: (string | number | null)[] = [];
  if (patch.name !== undefined) (cols.push('name = ?'), vals.push(patch.name?.trim() || null));
  if (patch.defaultMinutes !== undefined) (cols.push('default_minutes = ?'), vals.push(patch.defaultMinutes));
  if (patch.sessionType !== undefined)
    (cols.push('session_type = ?'), vals.push(patch.sessionType === 'anything' ? null : patch.sessionType));
  if (patch.blockListId !== undefined) (cols.push('block_list_id = ?'), vals.push(patch.blockListId));
  if (!cols.length) return;
  await db.runAsync(`UPDATE dragon SET ${cols.join(', ')} WHERE id = ?`, ...vals, id);
}

// ---------- focus types the user made ----------

const FOCUS_TYPES_KEY: SettingKey = 'focus_types';

/** Change the saved list. Reading and writing are one transaction. */
export async function addFocusType(type: string) {
  const db = await getDb();
  await db.withExclusiveTransactionAsync(async (txn) => {
    const row = await txn.getFirstAsync<{ value: string }>('SELECT value FROM app_setting WHERE key = ?', FOCUS_TYPES_KEY);
    const list = ownFocusTypes([...parseFocusTypes(row?.value ?? null), type]);
    await txn.runAsync('INSERT OR REPLACE INTO app_setting (key, value) VALUES (?, ?)', FOCUS_TYPES_KEY, JSON.stringify(list));
  });
}

/** Take a type off the list. Dragons that had it go back to anything. */
export async function removeFocusType(type: string) {
  const db = await getDb();
  await db.withExclusiveTransactionAsync(async (txn) => {
    const row = await txn.getFirstAsync<{ value: string }>('SELECT value FROM app_setting WHERE key = ?', FOCUS_TYPES_KEY);
    const list = parseFocusTypes(row?.value ?? null).filter((x) => !sameFocusType(x, type));
    await txn.runAsync('INSERT OR REPLACE INTO app_setting (key, value) VALUES (?, ?)', FOCUS_TYPES_KEY, JSON.stringify(list));
    const dragons = await txn.getAllAsync<{ id: string; session_type: string }>(
      'SELECT id, session_type FROM dragon WHERE session_type IS NOT NULL',
    );
    for (const d of dragons) {
      if (sameFocusType(d.session_type, type)) await txn.runAsync('UPDATE dragon SET session_type = NULL WHERE id = ?', d.id);
    }
  });
}

// ---------- sessions ----------

export type SaveResult = { saved: boolean; dragonId: string; xpBefore: number; xpAfter: number };

/**
 * Save a finished session and add its XP, in one transaction keyed by the
 * session id. Saving the same session twice changes nothing, so a crash
 * between saving and `confirmSaved` can't double the XP.
 */
export async function saveFinishedSession(
  s: FinishedInput,
  opts: { random: number; forceSex?: Sex | null; utcOffsetMin?: number },
): Promise<SaveResult> {
  const db = await getDb();
  let result: SaveResult = { saved: false, dragonId: s.dragonId, xpBefore: 0, xpAfter: 0 };
  await db.withExclusiveTransactionAsync(async (txn) => {
    const dragon = await txn.getFirstAsync<DragonRow>('SELECT * FROM dragon WHERE id = ?', s.dragonId);
    if (!dragon) return; // dragon gone (developer reset): drop the session
    const exists = await txn.getFirstAsync<{ id: string }>('SELECT id FROM session WHERE id = ?', s.id);
    if (exists) {
      result = { saved: false, dragonId: s.dragonId, xpBefore: dragon.xp, xpAfter: dragon.xp };
      return;
    }
    const award = xpForOutcome(s.outcome, s.elapsedMs, s.plannedMinutes);
    const grown = applyXp({ xp: dragon.xp, sex: dragon.sex }, award, opts.random, opts.forceSex);
    const offset = opts.utcOffsetMin ?? -new Date(s.startedAt).getTimezoneOffset();
    await txn.runAsync(
      `INSERT INTO session (id, dragon_id, planned_minutes, started_at, utc_offset_min, ended_at, outcome, xp_awarded, focus_minutes, paused_ms)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      s.id,
      s.dragonId,
      s.plannedMinutes,
      s.startedAt,
      offset,
      s.endedAt,
      s.outcome,
      award,
      focusMinutesFor(s.outcome, s.elapsedMs, s.plannedMinutes),
      Math.max(0, Math.round(s.pausedMs)),
    );
    await txn.runAsync(
      'UPDATE dragon SET xp = ?, sex = ?, hatched_at = COALESCE(hatched_at, ?) WHERE id = ?',
      grown.xp,
      grown.sex,
      grown.hatchedNow ? s.endedAt : null,
      s.dragonId,
    );
    result = { saved: true, dragonId: s.dragonId, xpBefore: dragon.xp, xpAfter: grown.xp };
  });
  return result;
}

/** Sessions whose reward has not been shown yet, oldest first. */
export async function unseenSessions(): Promise<SessionRow[]> {
  const db = await getDb();
  return db.getAllAsync<SessionRow>('SELECT * FROM session WHERE seen_at IS NULL ORDER BY ended_at');
}

/**
 * XP a dragon had before a set of sessions: its current XP minus what those
 * sessions and any later ones awarded. Keeps stage out of the database.
 */
export async function xpBeforeSessions(dragonId: string, firstEndedAt: number): Promise<number> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ xp: number; later: number | null }>(
    `SELECT d.xp AS xp,
            (SELECT SUM(xp_awarded) FROM session WHERE dragon_id = d.id AND ended_at >= ?) AS later
     FROM dragon d WHERE d.id = ?`,
    firstEndedAt,
    dragonId,
  );
  return Math.max(0, (row?.xp ?? 0) - (row?.later ?? 0));
}

export async function markSessionsSeen(ids: string[], now = Date.now()) {
  if (!ids.length) return;
  const db = await getDb();
  await db.runAsync(
    `UPDATE session SET seen_at = ? WHERE id IN (${ids.map(() => '?').join(',')})`,
    now,
    ...ids,
  );
}

export async function allSessions(): Promise<(SessionRow & { dragon_name: string | null; kind: string })[]> {
  const db = await getDb();
  return db.getAllAsync(
    `SELECT s.*, d.name AS dragon_name, d.kind AS kind
     FROM session s JOIN dragon d ON d.id = s.dragon_id ORDER BY s.started_at`,
  );
}

/** Every session, for the statistics. */
export async function statSessions(): Promise<StatSession[]> {
  const db = await getDb();
  return db.getAllAsync<StatSession>(
    `SELECT dragon_id AS dragonId, started_at AS startedAt, utc_offset_min AS utcOffsetMin,
            focus_minutes AS focusMinutes, paused_ms AS pausedMs, outcome
     FROM session ORDER BY started_at`,
  );
}

/** Everything a server would not have yet. Nothing sends it: there are no accounts so far. */
export async function unsentChanges(): Promise<CloudChanges> {
  const db = await getDb();
  const dragons = await db.getAllAsync<DragonRow>('SELECT * FROM dragon ORDER BY created_at');
  const sessions = await db.getAllAsync<SessionRow>('SELECT * FROM session WHERE synced_at IS NULL ORDER BY started_at');
  return { dragons: dragons.filter(isUnsent).map(toCloudDragon), sessions: sessions.map(toCloudSession) };
}

// ---------- block lists ----------

export async function blockListApps(listId: string): Promise<string[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ package_name: string }>(
    'SELECT package_name FROM block_list_app WHERE block_list_id = ? ORDER BY package_name',
    listId,
  );
  return rows.map((r) => r.package_name);
}

export async function setBlockListApps(listId: string, packages: string[]) {
  const db = await getDb();
  await db.withExclusiveTransactionAsync(async (txn) => {
    await txn.runAsync('DELETE FROM block_list_app WHERE block_list_id = ?', listId);
    for (const p of new Set(packages)) {
      await txn.runAsync('INSERT INTO block_list_app (block_list_id, package_name) VALUES (?, ?)', listId, p);
    }
  });
}

/** A dragon's own list, created on first use. Its id is stable per dragon. */
export async function ensureOwnBlockList(dragon: Dragon): Promise<string> {
  const db = await getDb();
  const listId = `dragon-${dragon.id}`;
  await db.runAsync('INSERT OR IGNORE INTO block_list (id, name) VALUES (?, ?)', listId, dragon.name ?? 'Own list');
  return listId;
}

export const effectiveBlockListId = (d: Pick<Dragon, 'blockListId'>) => d.blockListId ?? DEFAULT_BLOCK_LIST_ID;

// ---------- settings ----------

export type SettingKey =
  | 'theme' | 'setup_done' | 'current_dragon_id' | 'force_sex' | 'shortcut_key' | 'last_backup_at' | 'focus_types';

export async function getSetting(key: SettingKey): Promise<string | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM app_setting WHERE key = ?', key);
  return row?.value ?? null;
}

export async function setSetting(key: SettingKey, value: string | null) {
  const db = await getDb();
  if (value === null) await db.runAsync('DELETE FROM app_setting WHERE key = ?', key);
  else await db.runAsync('INSERT OR REPLACE INTO app_setting (key, value) VALUES (?, ?)', key, value);
}


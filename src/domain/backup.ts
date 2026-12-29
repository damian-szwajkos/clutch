/**
 * Backup file format and the rules for restoring one. Pure: no React, no
 * database, no native. The file is made and read on the phone; it only
 * leaves the phone if the user shares it somewhere.
 *
 * Restoring merges, it never wipes:
 * - Dragons are matched by egg id, because the egg on the key ring keeps
 *   its id. A dragon the phone doesn't have is added as it was.
 * - Sessions are matched by session id. A session already on the phone is
 *   skipped, so restoring the same file twice changes nothing.
 * - A matched dragon gains the XP of the sessions that were added. XP is
 *   never copied over, and level and stage still come from XP.
 * - Restored sessions count as seen: no celebrations for old news.
 */
import { ownFocusTypes } from './focusTypes';
import { XP_PER_MINUTE } from './progress';
import { pickSex, isHatched, type Sex } from './rules';
import { OUTCOMES, type Outcome } from './outcome';

export const BACKUP_APP = 'clutch';
export const BACKUP_FORMAT = 1;
export const BACKUP_MIME_TYPE = 'application/json';

export type BackupPlatform = 'android' | 'ios';

export type BackupDragon = {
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
};

export type BackupSession = {
  id: string;
  dragon_id: string;
  planned_minutes: number;
  started_at: number;
  utc_offset_min: number;
  ended_at: number;
  outcome: Outcome;
  xp_awarded: number;
  seen_at: number | null;
  /** Missing in files from before pauses and statistics. */
  focus_minutes?: number;
  paused_ms?: number;
};

export type BackupBlockList = { id: string; name: string; apps: string[] };

export type Backup = {
  app: typeof BACKUP_APP;
  format: typeof BACKUP_FORMAT;
  exportedAt: number;
  /** Block lists hold Android package names; they mean nothing on iPhone. */
  platform: BackupPlatform;
  dragons: BackupDragon[];
  sessions: BackupSession[];
  blockLists: BackupBlockList[];
  currentDragonId: string | null;
  shortcutKey: string | null;
  /** Types the user made. Missing in files from before that. */
  focusTypes?: string[];
};

export function backupFileName(exportedAt: number): string {
  const d = new Date(exportedAt);
  const p = (n: number) => String(n).padStart(2, '0');
  return `clutch-backup-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}.json`;
}

export function serializeBackup(b: Backup): string {
  return JSON.stringify(b);
}

// ---------- reading ----------

export type ParseError = 'not-json' | 'not-clutch' | 'newer-format' | 'invalid' | 'unknown-kind';
export type ParseResult = { ok: true; backup: Backup } | { ok: false; reason: ParseError };

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === 'string' && v.length > 0;
const isInt = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v);
const isNat = (v: unknown): v is number => isInt(v) && v >= 0;
const strOrNull = (v: unknown) => v === null || typeof v === 'string';
const intOrNull = (v: unknown) => v === null || isInt(v);

function validDragon(d: unknown): d is BackupDragon {
  return (
    isObj(d) &&
    isStr(d.id) &&
    isStr(d.egg_id) &&
    isStr(d.kind) &&
    (d.sex === null || d.sex === 'm' || d.sex === 'f') &&
    strOrNull(d.name) &&
    isNat(d.xp) &&
    isInt(d.default_minutes) &&
    d.default_minutes > 0 &&
    strOrNull(d.session_type) &&
    strOrNull(d.block_list_id) &&
    isInt(d.created_at) &&
    intOrNull(d.hatched_at)
  );
}

function validSession(s: unknown): s is BackupSession {
  return (
    isObj(s) &&
    isStr(s.id) &&
    isStr(s.dragon_id) &&
    isInt(s.planned_minutes) &&
    s.planned_minutes > 0 &&
    isInt(s.started_at) &&
    isInt(s.utc_offset_min) &&
    isInt(s.ended_at) &&
    (OUTCOMES as readonly unknown[]).includes(s.outcome) &&
    isNat(s.xp_awarded) &&
    intOrNull(s.seen_at) &&
    (s.focus_minutes === undefined || isNat(s.focus_minutes)) &&
    (s.paused_ms === undefined || isNat(s.paused_ms))
  );
}

function validList(l: unknown): l is BackupBlockList {
  return isObj(l) && isStr(l.id) && typeof l.name === 'string' && Array.isArray(l.apps) && l.apps.every(isStr);
}

/** Read a backup file. Anything odd rejects the whole file: half a restore is worse than none. */
export function parseBackup(text: string, knownKinds: readonly string[]): ParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'not-json' };
  }
  if (!isObj(raw) || raw.app !== BACKUP_APP) return { ok: false, reason: 'not-clutch' };
  if (!isInt(raw.format)) return { ok: false, reason: 'invalid' };
  if (raw.format > BACKUP_FORMAT) return { ok: false, reason: 'newer-format' };
  if (raw.format !== BACKUP_FORMAT) return { ok: false, reason: 'invalid' };

  const { dragons, sessions, blockLists } = raw;
  if (
    !isInt(raw.exportedAt) ||
    (raw.platform !== 'android' && raw.platform !== 'ios') ||
    !Array.isArray(dragons) ||
    !Array.isArray(sessions) ||
    !Array.isArray(blockLists) ||
    !dragons.every(validDragon) ||
    !sessions.every(validSession) ||
    !blockLists.every(validList) ||
    !strOrNull(raw.currentDragonId) ||
    !strOrNull(raw.shortcutKey) ||
    !(raw.focusTypes === undefined || (Array.isArray(raw.focusTypes) && raw.focusTypes.every(isStr)))
  ) {
    return { ok: false, reason: 'invalid' };
  }

  const dragonIds = new Set(dragons.map((d) => d.id));
  const eggIds = new Set(dragons.map((d) => d.egg_id));
  const sessionIds = new Set(sessions.map((s) => s.id));
  if (
    dragonIds.size !== dragons.length ||
    eggIds.size !== dragons.length ||
    sessionIds.size !== sessions.length ||
    !sessions.every((s) => dragonIds.has(s.dragon_id))
  ) {
    return { ok: false, reason: 'invalid' };
  }
  if (!dragons.every((d) => knownKinds.includes(d.kind))) return { ok: false, reason: 'unknown-kind' };

  return {
    ok: true,
    backup: {
      app: BACKUP_APP,
      format: BACKUP_FORMAT,
      exportedAt: raw.exportedAt,
      platform: raw.platform,
      dragons,
      sessions,
      blockLists,
      currentDragonId: (raw.currentDragonId as string | null) ?? null,
      shortcutKey: (raw.shortcutKey as string | null) ?? null,
      ...(raw.focusTypes ? { focusTypes: raw.focusTypes as string[] } : {}),
    },
  };
}

// ---------- restoring ----------

/** What the phone already has, as far as a restore needs to know. */
export type LocalState = {
  platform: BackupPlatform;
  dragons: BackupDragon[];
  /** Session count per local dragon id. */
  sessionCounts: Record<string, number>;
  sessionIds: ReadonlySet<string>;
  blockListIds: ReadonlySet<string>;
  currentDragonId: string | null;
  shortcutKey: string | null;
  focusTypes: string[];
};

export type DragonUpdate = Pick<
  BackupDragon,
  'id' | 'xp' | 'sex' | 'name' | 'hatched_at' | 'default_minutes' | 'session_type' | 'block_list_id'
>;

export type RestorePlan = {
  insertBlockLists: { id: string; name: string }[];
  /** Inserted with INSERT OR IGNORE: apps already on a list stay. */
  insertBlockListApps: { block_list_id: string; package_name: string }[];
  insertDragons: BackupDragon[];
  updateDragons: DragonUpdate[];
  insertSessions: Required<BackupSession>[];
  setCurrentDragonId: string | null;
  setShortcutKey: string | null;
  /** The phone's own types plus the ones in the file, or null if the file adds none. */
  setFocusTypes: string[] | null;
  summary: { newDragons: number; mergedDragons: number; newSessions: number; xpAdded: number };
};

export type RestoreContext = {
  now: number;
  /** Fresh id for a dragon whose id is taken by a different egg. */
  newId: () => string;
  /** 0 to 1, used only if a merged dragon hatches and has no sex yet. */
  random: number;
};

const ownListPrefix = 'dragon-';

export function planRestore(local: LocalState, backup: Backup, ctx: RestoreContext): RestorePlan {
  const localByEgg = new Map(local.dragons.map((d) => [d.egg_id, d]));
  const localIds = new Set(local.dragons.map((d) => d.id));

  // Backup dragon id -> id on this phone.
  const dragonIdMap = new Map<string, string>();
  for (const d of backup.dragons) {
    const match = localByEgg.get(d.egg_id);
    if (match) dragonIdMap.set(d.id, match.id);
    else dragonIdMap.set(d.id, localIds.has(d.id) ? ctx.newId() : d.id);
  }

  // Block lists: a dragon's own list follows its dragon's id.
  const listIdMap = new Map<string, string>();
  for (const l of backup.blockLists) {
    const ownerId = l.id.startsWith(ownListPrefix) ? l.id.slice(ownListPrefix.length) : null;
    const mapped = ownerId && dragonIdMap.get(ownerId);
    listIdMap.set(l.id, mapped ? `${ownListPrefix}${mapped}` : l.id);
  }
  const mapList = (id: string | null) => (id === null ? null : (listIdMap.get(id) ?? null));

  const insertBlockLists: RestorePlan['insertBlockLists'] = [];
  const insertBlockListApps: RestorePlan['insertBlockListApps'] = [];
  for (const l of backup.blockLists) {
    const id = listIdMap.get(l.id)!;
    if (!local.blockListIds.has(id)) insertBlockLists.push({ id, name: l.name });
    if (backup.platform === local.platform) {
      for (const p of l.apps) insertBlockListApps.push({ block_list_id: id, package_name: p });
    }
  }

  // Sessions not on the phone yet, moved to the phone's dragon ids.
  const insertSessions: RestorePlan['insertSessions'] = [];
  const xpGained = new Map<string, number>();
  for (const s of backup.sessions) {
    if (local.sessionIds.has(s.id)) continue;
    const dragonId = dragonIdMap.get(s.dragon_id)!;
    insertSessions.push({
      ...s,
      dragon_id: dragonId,
      seen_at: s.seen_at ?? ctx.now,
      focus_minutes: s.focus_minutes ?? Math.floor(s.xp_awarded / XP_PER_MINUTE),
      paused_ms: s.paused_ms ?? 0,
    });
    xpGained.set(dragonId, (xpGained.get(dragonId) ?? 0) + s.xp_awarded);
  }

  const insertDragons: BackupDragon[] = [];
  const updateDragons: DragonUpdate[] = [];
  let xpAdded = 0;
  for (const d of backup.dragons) {
    const id = dragonIdMap.get(d.id)!;
    const match = localByEgg.get(d.egg_id);
    const gained = xpGained.get(id) ?? 0;
    if (!match) {
      // New to this phone: as it was, but its XP is what its sessions earned,
      // so a hand-edited file can't make a dragon bigger than its history.
      const hatched = isHatched(gained);
      insertDragons.push({
        ...d,
        id,
        xp: gained,
        sex: hatched ? (d.sex ?? pickSex(ctx.random)) : null,
        hatched_at: hatched ? (d.hatched_at ?? ctx.now) : null,
        block_list_id: mapList(d.block_list_id),
      });
      xpAdded += gained;
      continue;
    }
    const fresh = (local.sessionCounts[match.id] ?? 0) === 0;
    const xp = match.xp + gained;
    const hatched = isHatched(xp);
    const sex = match.sex ?? (hatched ? (d.sex ?? pickSex(ctx.random)) : null);
    const hatchedAt = hatched ? earliest(match.hatched_at, d.hatched_at) ?? ctx.now : null;
    // A dragon with no sessions on this phone was just connected: take the
    // usual session from the backup. Otherwise the phone's choices win.
    const settingsFrom = fresh ? d : match;
    const update: DragonUpdate = {
      id,
      xp,
      sex,
      hatched_at: hatchedAt,
      name: match.name ?? d.name,
      default_minutes: settingsFrom.default_minutes,
      session_type: settingsFrom.session_type,
      block_list_id: match.block_list_id ?? mapList(d.block_list_id),
    };
    if (!sameUpdate(match, update)) updateDragons.push(update);
    xpAdded += gained;
  }

  const focusTypes = ownFocusTypes(local.focusTypes, backup.focusTypes);
  const backupCurrent = backup.currentDragonId ? dragonIdMap.get(backup.currentDragonId) : undefined;

  return {
    insertBlockLists,
    insertBlockListApps,
    insertDragons,
    updateDragons,
    insertSessions,
    setCurrentDragonId: local.currentDragonId === null && backupCurrent ? backupCurrent : null,
    setShortcutKey: local.shortcutKey === null && backup.shortcutKey ? backup.shortcutKey : null,
    setFocusTypes: focusTypes.length > local.focusTypes.length ? focusTypes : null,
    summary: {
      newDragons: insertDragons.length,
      mergedDragons: backup.dragons.length - insertDragons.length,
      newSessions: insertSessions.length,
      xpAdded,
    },
  };
}

function earliest(a: number | null, b: number | null): number | null {
  if (a === null) return b;
  if (b === null) return a;
  return Math.min(a, b);
}

function sameUpdate(d: BackupDragon, u: DragonUpdate): boolean {
  return (Object.keys(u) as (keyof DragonUpdate)[]).every((k) => d[k] === u[k]);
}

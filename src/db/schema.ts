/**
 * Migrations, applied in order and tracked with PRAGMA user_version.
 * Never edit a migration that has shipped: add a new one.
 * Level and stage are never stored. They always come from `xp`.
 */
export const DEFAULT_BLOCK_LIST_ID = 'default';

export const MIGRATIONS: readonly string[] = [
  // 1: the schema from the brief, plus app settings and "celebration seen".
  `
  CREATE TABLE block_list (
    id TEXT PRIMARY KEY, name TEXT NOT NULL
  );
  CREATE TABLE block_list_app (
    block_list_id TEXT NOT NULL REFERENCES block_list(id) ON DELETE CASCADE,
    package_name TEXT NOT NULL,
    PRIMARY KEY (block_list_id, package_name)
  );
  CREATE TABLE dragon (
    id TEXT PRIMARY KEY,
    egg_id TEXT NOT NULL UNIQUE,
    kind TEXT NOT NULL,
    sex TEXT CHECK (sex IN ('m','f')),
    name TEXT,
    xp INTEGER NOT NULL DEFAULT 0,
    default_minutes INTEGER NOT NULL DEFAULT 25,
    session_type TEXT,
    block_list_id TEXT REFERENCES block_list(id),
    created_at INTEGER NOT NULL,
    hatched_at INTEGER
  );
  CREATE TABLE session (
    id TEXT PRIMARY KEY,
    dragon_id TEXT NOT NULL REFERENCES dragon(id),
    planned_minutes INTEGER NOT NULL,
    started_at INTEGER NOT NULL,
    utc_offset_min INTEGER NOT NULL,
    ended_at INTEGER NOT NULL,
    outcome TEXT NOT NULL CHECK (outcome IN ('completed','ended_early','interrupted')),
    xp_awarded INTEGER NOT NULL
  );
  ALTER TABLE session ADD COLUMN seen_at INTEGER;
  CREATE INDEX session_dragon ON session(dragon_id, started_at);
  CREATE TABLE app_setting (
    key TEXT PRIMARY KEY, value TEXT NOT NULL
  );
  INSERT INTO block_list (id, name) VALUES ('${DEFAULT_BLOCK_LIST_ID}', 'Default');
  `,

  // 2: focus and pause time per session, for the statistics. And what a later
  // sync needs: when a dragon last changed, and when each row was last sent
  // (synced_at stays NULL while there are no accounts). XP and the block list
  // don't count as a change: XP comes from the sessions, and blocked apps
  // never leave the phone.
  `
  ALTER TABLE session ADD COLUMN focus_minutes INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE session ADD COLUMN paused_ms INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE session ADD COLUMN synced_at INTEGER;
  UPDATE session SET focus_minutes = xp_awarded / 10;
  ALTER TABLE dragon ADD COLUMN updated_at INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE dragon ADD COLUMN synced_at INTEGER;
  UPDATE dragon SET updated_at = MAX(created_at, COALESCE(hatched_at, 0));
  CREATE TRIGGER dragon_changed AFTER UPDATE OF name, sex, hatched_at, default_minutes, session_type ON dragon
  WHEN OLD.name IS NOT NEW.name OR OLD.sex IS NOT NEW.sex OR OLD.hatched_at IS NOT NEW.hatched_at
    OR OLD.default_minutes IS NOT NEW.default_minutes OR OLD.session_type IS NOT NEW.session_type
  BEGIN
    UPDATE dragon SET updated_at = CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER) WHERE id = NEW.id;
  END;
  `,
];

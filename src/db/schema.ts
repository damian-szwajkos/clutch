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
];

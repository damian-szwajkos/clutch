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
  egg_id TEXT NOT NULL UNIQUE,          -- from the NFC tag
  kind TEXT NOT NULL,                   -- ember | moss | frost
  sex TEXT CHECK (sex IN ('m','f')),    -- NULL until it hatches
  name TEXT,                            -- NULL until it hatches
  xp INTEGER NOT NULL DEFAULT 0,        -- level and stage come from this
  default_minutes INTEGER NOT NULL DEFAULT 25,
  session_type TEXT,                    -- NULL means "Anything"
  block_list_id TEXT REFERENCES block_list(id),  -- NULL means the default list
  created_at INTEGER NOT NULL,
  hatched_at INTEGER
);
CREATE TABLE session (
  id TEXT PRIMARY KEY,                  -- also makes the XP award idempotent
  dragon_id TEXT NOT NULL REFERENCES dragon(id),
  planned_minutes INTEGER NOT NULL,
  started_at INTEGER NOT NULL,          -- UTC, epoch ms
  utc_offset_min INTEGER NOT NULL,      -- local time, for later charts
  ended_at INTEGER NOT NULL,
  outcome TEXT NOT NULL CHECK (outcome IN ('completed','ended_early','interrupted')),
  xp_awarded INTEGER NOT NULL
);

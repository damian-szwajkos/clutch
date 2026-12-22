/**
 * What a server may get once there are accounts. Pure, and not sent anywhere
 * yet: Clutch keeps everything on the phone. These functions are the only
 * list of fields that may leave it. Blocked apps are never on that list, and
 * XP isn't either, because it is the sum of the sessions.
 */
import type { Outcome } from './outcome';
import type { Sex } from './rules';

export type CloudDragon = {
  id: string;
  egg_id: string;
  kind: string;
  sex: Sex | null;
  name: string | null;
  default_minutes: number;
  session_type: string | null;
  created_at: number;
  hatched_at: number | null;
  updated_at: number;
};

export type CloudSession = {
  id: string;
  dragon_id: string;
  planned_minutes: number;
  started_at: number;
  utc_offset_min: number;
  ended_at: number;
  outcome: Outcome;
  xp_awarded: number;
  focus_minutes: number;
  paused_ms: number;
};

export type CloudChanges = { dragons: CloudDragon[]; sessions: CloudSession[] };

/** Never sent, or changed after it was sent. */
export const isUnsent = (row: { updated_at: number; synced_at: number | null }) =>
  row.synced_at === null || row.updated_at > row.synced_at;

export const toCloudDragon = (d: CloudDragon): CloudDragon => ({
  id: d.id,
  egg_id: d.egg_id,
  kind: d.kind,
  sex: d.sex,
  name: d.name,
  default_minutes: d.default_minutes,
  session_type: d.session_type,
  created_at: d.created_at,
  hatched_at: d.hatched_at,
  updated_at: d.updated_at,
});

export const toCloudSession = (s: CloudSession): CloudSession => ({
  id: s.id,
  dragon_id: s.dragon_id,
  planned_minutes: s.planned_minutes,
  started_at: s.started_at,
  utc_offset_min: s.utc_offset_min,
  ended_at: s.ended_at,
  outcome: s.outcome,
  xp_awarded: s.xp_awarded,
  focus_minutes: s.focus_minutes,
  paused_ms: s.paused_ms,
});

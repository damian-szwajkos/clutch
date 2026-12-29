/**
 * What a dragon trains for. A few types come with the app, and the user can add
 * their own. A dragon stores the id of a built-in type or the words of an own one.
 * Pure TypeScript. The type never changes XP.
 */
import { SESSION_TYPES, type SessionType } from './rules';

export const FOCUS_TYPE_MAX_LENGTH = 20;

export const isBuiltInType = (type: string): type is SessionType => (SESSION_TYPES as readonly string[]).includes(type);

/** One space between words, none around them, and not too long for a chip. */
export const cleanFocusType = (input: string) =>
  Array.from(input.trim().replace(/\s+/g, ' ')).slice(0, FOCUS_TYPE_MAX_LENGTH).join('').trim();

const key = (s: string) => s.toLowerCase();

/** Capitals make no difference: "gym" and "Gym" are one type. */
export const sameFocusType = (a: string, b: string) => key(a) === key(b);

/** Every own type once: the saved ones, then any that only a dragon still has (from an old backup). */
export function ownFocusTypes(saved: readonly string[], used: readonly (string | null)[] = []): string[] {
  const seen = new Set<string>(SESSION_TYPES);
  const own: string[] = [];
  for (const raw of [...saved, ...used]) {
    if (raw === null) continue;
    const type = cleanFocusType(raw);
    if (!type || seen.has(key(type))) continue;
    seen.add(key(type));
    own.push(type);
  }
  return own;
}

/**
 * The type for what the user typed: a built-in one ("reading" finds Reading), an own one
 * that is already there in other capitals, or a new one. Null for nothing.
 */
export function focusTypeFromInput(
  input: string,
  own: readonly string[],
  builtInLabels: Record<SessionType, string>,
): { type: string; isNew: boolean } | null {
  const typed = cleanFocusType(input);
  if (!typed) return null;
  const builtIn = SESSION_TYPES.find((s) => s === key(typed) || key(builtInLabels[s]) === key(typed));
  if (builtIn) return { type: builtIn, isNew: false };
  const known = own.find((o) => sameFocusType(o, typed));
  return known ? { type: known, isNew: false } : { type: typed, isNew: true };
}

/** The saved list, from the text in the settings table. Anything odd counts as empty. */
export function parseFocusTypes(text: string | null): string[] {
  try {
    const list: unknown = JSON.parse(text ?? '[]');
    return Array.isArray(list) ? ownFocusTypes(list.filter((x): x is string => typeof x === 'string')) : [];
  } catch {
    return [];
  }
}

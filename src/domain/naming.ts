/** Naming a dragon is optional. Without a name it gets the name of its kind. */
export const NAME_MAX_LENGTH = 20;

/** What the user typed, without extra spaces. Null when nothing is left. */
export function cleanName(input: string): string | null {
  const clean = input.trim().replace(/\s+/g, ' ').slice(0, NAME_MAX_LENGTH).trim();
  return clean || null;
}

/** "Ember", or "Ember 2" when another dragon already has that name. */
export function defaultDragonName(kindName: string, taken: readonly (string | null)[]): string {
  const used = new Set(taken.map((n) => n?.toLowerCase()));
  let name = kindName;
  for (let n = 2; used.has(name.toLowerCase()); n++) name = `${kindName} ${n}`;
  return name;
}

/** The typed name, or the default one. `taken` holds the names of the other dragons. */
export const chooseName = (input: string, kindName: string, taken: readonly (string | null)[]): string =>
  cleanName(input) ?? defaultDragonName(kindName, taken);

/**
 * Kinds, stages and sprites in one data file. Screens never check
 * `kind === ...`: they read the entry. A new kind is one entry plus its art.
 */
import { cracksForXp, levelForXp, stageForLevel, type Stage } from '@/domain/progress';
import { isHatched, type Sex } from '@/domain/rules';
import { chooseName, defaultDragonName } from '@/domain/naming';
import { colors } from '@/theme';
import { sprite, spriteNames, type SpriteRef } from './artPack';
import { t } from './texts';

export type DragonKind = {
  id: string;
  /** Also the name of a dragon the user didn't name. */
  name: string;
  /** Background of its tiles and of the screens that celebrate it. */
  tile: string;
  /** Can the developer screen write this kind to a sticker? */
  ships: boolean;
};

/** Ship Ember and Moss first. Frost is ready and only needs `ships: true`. */
export const KINDS: readonly DragonKind[] = [
  { id: 'ember', name: 'Ember', tile: colors.apricot, ships: true },
  { id: 'moss', name: 'Moss', tile: colors.leaf, ships: true },
  { id: 'frost', name: 'Frost', tile: colors.sky, ships: false },
];

export const KIND_IDS = KINDS.map((k) => k.id);

export function kindOf(id: string): DragonKind {
  return KINDS.find((k) => k.id === id) ?? { id, name: id, tile: colors.soft, ships: false };
}

type Named = { id: string; kind: string; name: string | null; xp: number };

/** Its name, the kind's name if it hatched but has none yet, or null for an egg. */
export const dragonName = (d: Pick<Named, 'kind' | 'name' | 'xp'>): string | null =>
  d.name ?? (isHatched(d.xp) ? kindOf(d.kind).name : null);

/** For lists: "Toast" or "Ember egg". */
export const labelOf = (d: Pick<Named, 'kind' | 'name' | 'xp'>) => dragonName(d) ?? t.dragons.unnamedEgg(kindOf(d.kind).name);

/** At the start of a sentence: "Toast" or "The egg". */
export const whoOf = (d: Pick<Named, 'kind' | 'name' | 'xp'>) => dragonName(d) ?? t.common.theEgg;

const otherNames = (d: Named, all: readonly Named[]) => all.filter((o) => o.id !== d.id).map((o) => o.name);

/** The name this dragon gets when the user leaves the field empty. */
export const defaultNameFor = (d: Named, all: readonly Named[]) => defaultDragonName(kindOf(d.kind).name, otherNames(d, all));
export const nameFromInput = (input: string, d: Named, all: readonly Named[]) => chooseName(input, kindOf(d.kind).name, otherNames(d, all));

export const STAGE_NAMES: Record<Stage, string> = {
  egg: 'Egg',
  sootling: 'Sootling',
  scorchet: 'Scorchet',
  cindrake: 'Cindrake',
  highwyrm: 'Highwyrm',
};

/** What the art needs to know about a dragon. */
export type DragonLook = { kind: string; xp: number; sex: Sex | null };

export function stageOf(d: { xp: number }): Stage {
  return stageForLevel(levelForXp(d.xp));
}

/** The sprite for the nest and lists: an egg with cracks, or the dragon. */
export function lookSprite(d: DragonLook): SpriteRef {
  const stage = stageOf(d);
  if (stage === 'egg' || !d.sex) return sprite(spriteNames.egg(d.kind, cracksForXp(d.xp)), spriteNames.egg('ember', 0));
  return sprite(spriteNames.dragon(d.kind, stage, d.sex));
}

/** Sprite for a given stage, e.g. on the Growth screen. */
export function stageSprite(kind: string, stage: Stage, sex: Sex | null): SpriteRef {
  if (stage === 'egg') return sprite(spriteNames.egg(kind, 0), spriteNames.egg('ember', 0));
  return sprite(spriteNames.dragon(kind, stage, sex ?? 'm'));
}

export const eggIcon = (kind: string) => sprite(spriteNames.eggIcon(kind), spriteNames.eggIcon('ember'));
export const hatchingSprite = (kind: string) => sprite(spriteNames.hatching(kind), spriteNames.hatching('ember'));

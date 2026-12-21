/**
 * Kinds, stages and sprites in one data file. Screens never check
 * `kind === ...`: they read the entry. A new kind is one entry plus its art.
 */
import { cracksForXp, levelForXp, stageForLevel, type Stage } from '@/domain/progress';
import type { Sex } from '@/domain/rules';
import { colors } from '@/theme';
import { sprite, spriteNames, type SpriteRef } from './artPack';

export type DragonKind = {
  id: string;
  name: string;
  /** Shell colour for small UI marks. */
  shell: string;
  /** Can the developer screen write this kind to a sticker? */
  ships: boolean;
};

/** Ship Ember and Moss first. Frost is ready and only needs `ships: true`. */
export const KINDS: readonly DragonKind[] = [
  { id: 'ember', name: 'Ember', shell: colors.orange, ships: true },
  { id: 'moss', name: 'Moss', shell: '#7fae3c', ships: true },
  { id: 'frost', name: 'Frost', shell: '#9fd3f0', ships: false },
];

export const KIND_IDS = KINDS.map((k) => k.id);

export function kindOf(id: string): DragonKind {
  return KINDS.find((k) => k.id === id) ?? { id, name: id, shell: colors.grey, ships: false };
}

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
export const lcdSprite = (d: { xp: number; sex: Sex | null }) => sprite(spriteNames.lcd(stageOf(d), d.sex));

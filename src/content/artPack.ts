/**
 * How the art pack is named and drawn. To use different art:
 *   1. Put the PNGs in a folder and run `npm run assets -- path/to/folder`.
 *   2. If the file names follow another pattern, change the functions below.
 *   3. If a new kind is added, add one entry to KINDS in dragons.ts.
 * Screens never build sprite names themselves; they ask this file.
 */
import type { Daytime } from '@/domain/daytime';
import type { Stage } from '@/domain/progress';
import type { Sex } from '@/domain/rules';
import { MOVES } from './moves.generated';
import { SPRITES, SPRITE_SIZES, type SpriteKey } from './sprites.generated';

/** PNG pixels per art pixel. Sizes in this file are in art pixels. */
export const EXPORT_SCALE = 8;

/**
 * True for pixel art: sprites then only scale in whole screen pixels, so edges
 * stay sharp. The Ludo.ai pack is smooth, so it may scale freely.
 */
export const PIXEL_ART = false;

/** Number in the file name for each stage after the egg. */
const STAGE_NUMBER: Record<Exclude<Stage, 'egg'>, number> = {
  sootling: 1,
  scorchet: 2,
  cindrake: 3,
  highwyrm: 4,
};

/** Babies look the same for both sexes; the look differs from scorchet on. */
const SHARED_LOOK: readonly Stage[] = ['sootling'];

export const spriteNames = {
  egg: (kind: string, cracks: number) => `egg-${kind}-crack${cracks}`,
  eggIcon: (kind: string) => `egg-${kind}-icon`,
  hatching: (kind: string) => `hatching-${kind}`,
  dragon: (kind: string, stage: Exclude<Stage, 'egg'>, sex: Sex) =>
    SHARED_LOOK.includes(stage)
      ? `dragon-${kind}-${STAGE_NUMBER[stage]}-${stage}`
      : `dragon-${kind}-${sex}-${STAGE_NUMBER[stage]}-${stage}`,
  /** The whole nest picture, and its front rim again on a clear background. Same place at every time of day. */
  sceneNest: (at: Daytime) => `scene-nest${at === 'day' ? '' : `-${at}`}`,
  sceneNestFront: (at: Daytime) => `scene-nest${at === 'day' ? '' : `-${at}`}-front`,
  /** The same hill without the nest, for dragons that have outgrown it. */
  sceneGround: (at: Daytime) => `scene-ground${at === 'day' ? '' : `-${at}`}`,
  sceneFocus: 'scene-focus',
  sceneShadow: 'scene-shadow',
} as const;

export function hasSprite(name: string): name is SpriteKey {
  return name in SPRITES;
}

export type SpriteRef = { source: number; w: number; h: number; name: SpriteKey };

/** Look a sprite up by name. Falls back so a missing file never crashes a screen. */
export function sprite(name: string, fallback?: string): SpriteRef {
  const key = hasSprite(name) ? name : fallback && hasSprite(fallback) ? fallback : null;
  if (!key) throw new Error(`Missing sprite "${name}". Run npm run assets, or check artPack.ts.`);
  return { source: SPRITES[key], ...SPRITE_SIZES[key], name: key };
}

/** The animations of a dragon, if it has them. Made by scripts/build-dragon-moves.py. */
export const movesOf = (s: SpriteRef) => MOVES[s.name] ?? null;

/** Eggs rock now and then; a dragon without animations only breathes. */
export const isShell = (s: SpriteRef) => /^(egg|hatching)-/.test(s.name);

/** Size in art pixels. */
export const artSize = (s: SpriteRef) => ({ w: s.w / EXPORT_SCALE, h: s.h / EXPORT_SCALE });

/**
 * Scene layout in art pixels. The egg or dragon stands with its bottom at
 * `restY`, centred on `centerX`, drawn between the nest and its front rim.
 * Without a nest it stands on the grass at `groundY`.
 * `subjectScale` makes a dragon grow with its stage; 1 is the sprite's own size.
 */
export const SCENE = {
  width: 166,
  height: 191.5,
  centerX: 84.4,
  restY: 147.5,
  groundY: 157,
  subjectScale: { egg: 1.1, sootling: 1.25, scorchet: 1.5, cindrake: 1.6, highwyrm: 1.7 } satisfies Record<Stage, number>,
} as const;

/** Who sits in the nest. The others are too big for it and stand on the grass. Add a stage to give it the nest back. */
const IN_NEST: readonly Stage[] = ['egg', 'sootling'];

export const sitsInNest = (stage: Stage) => IN_NEST.includes(stage);

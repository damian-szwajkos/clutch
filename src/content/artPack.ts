/**
 * How the art pack is named and drawn. To use different art:
 *   1. Put the PNGs in a folder and run `npm run assets -- path/to/folder`.
 *   2. If the file names follow another pattern, change the functions below.
 *   3. If a new kind is added, add one entry to KINDS in dragons.ts.
 * Screens never build sprite names themselves; they ask this file.
 */
import type { Stage } from '@/domain/progress';
import type { Sex } from '@/domain/rules';
import { SPRITES, SPRITE_SIZES, type SpriteKey } from './sprites.generated';

/** PNG pixels per art pixel. The brief's pack is exported at 8x. */
export const EXPORT_SCALE = 8;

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
  /** LCD focus art is shared by all kinds. */
  lcd: (stage: Stage, sex: Sex | null) =>
    stage === 'egg'
      ? 'lcd-egg'
      : SHARED_LOOK.includes(stage)
        ? `lcd-${STAGE_NUMBER[stage]}-${stage}`
        : `lcd-${sex ?? 'm'}-${STAGE_NUMBER[stage]}-${stage}`,
  sceneSky: 'scene-sky',
  sceneNest: 'scene-nest',
  sceneLcdHills: 'scene-lcd-hills',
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

/** Size in art pixels. */
export const artSize = (s: SpriteRef) => ({ w: s.w / EXPORT_SCALE, h: s.h / EXPORT_SCALE });

/**
 * Scene layout in art pixels. The sky and the nest share one size and are
 * stacked; the egg or dragon stands with its bottom at `restY`, drawn
 * between the sky and the nest so the nest's rim sits in front of the egg.
 */
export const SCENE = {
  width: 78,
  height: 90,
  restY: { egg: 80, dragon: 77 },
} as const;

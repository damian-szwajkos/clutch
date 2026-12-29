import { useEffect, useState } from 'react';
import { AccessibilityInfo, Image, PixelRatio, View, type StyleProp, type ViewStyle } from 'react-native';
import { artSize, isShell, movesOf, PIXEL_ART, type SpriteRef } from '@/content/artPack';
import { Moves } from './Moves';
import { Swaying } from './Swaying';

/**
 * Points per art pixel such that one art pixel is a whole number of screen
 * pixels, so edges stay sharp. `mode: 'fit'` never goes above `desired`.
 * Smooth art packs need no snapping.
 */
export function snapArtScale(desired: number, mode: 'nearest' | 'fit' = 'nearest'): number {
  if (!PIXEL_ART) return desired;
  const density = PixelRatio.get();
  const raw = desired * density;
  const px = Math.max(1, mode === 'fit' ? Math.floor(raw) : Math.round(raw));
  return px / density;
}

export function useReduceMotion(): boolean {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduce);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => sub.remove();
  }, []);
  return reduce;
}

type Props = {
  sprite: SpriteRef;
  /** Wanted points per art pixel. Defaults to 4. */
  scale?: number;
  /** Largest width or height in points; the scale shrinks to fit. */
  maxWidth?: number;
  maxHeight?: number;
  /**
   * Breathing, wings, tail and a bit of fire. Eggs rock. Never when the user wants less motion.
   * For a picture that may start or stop moving, pass false, not undefined: then it changes without a flicker. */
  alive?: boolean;
  /** Grey silhouette, e.g. for stages not reached yet. */
  tint?: string;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
};

export function Sprite({ sprite, scale = 4, maxWidth, maxHeight, alive, tint, style, accessibilityLabel }: Props) {
  const art = artSize(sprite);
  let desired = scale;
  if (maxWidth) desired = Math.min(desired, maxWidth / art.w);
  if (maxHeight) desired = Math.min(desired, maxHeight / art.h);
  const s = snapArtScale(desired, maxWidth || maxHeight ? 'fit' : 'nearest');
  const reduceMotion = useReduceMotion();
  const moving = !!alive && !reduceMotion;
  const moves = movesOf(sprite);
  const width = art.w * s;
  const height = art.h * s;
  return (
    <View style={[{ width, height }, style]} accessible={!!accessibilityLabel} accessibilityLabel={accessibilityLabel} accessibilityRole="image">
      {alive === undefined ? (
        <Image source={sprite.source} style={{ width, height, tintColor: tint }} resizeMode="stretch" fadeDuration={0} />
      ) : moves ? (
        <Moves key={sprite.name} still={sprite.source} moves={moves} alive={moving} width={width} height={height} />
      ) : (
        <Swaying source={sprite.source} rocks={isShell(sprite)} alive={moving} width={width} height={height} />
      )}
    </View>
  );
}

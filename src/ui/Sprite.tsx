import { useEffect, useState } from 'react';
import { AccessibilityInfo, Image, PixelRatio, View, type StyleProp, type ViewStyle } from 'react-native';
import { artSize, PIXEL_ART, type SpriteRef } from '@/content/artPack';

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

/** Idle motion: up 5 px, down 5 px, about once a second, no easing. */
export function useBob(enabled: boolean): number {
  const reduce = useReduceMotion();
  const [up, setUp] = useState(false);
  useEffect(() => {
    if (!enabled || reduce) return;
    const id = setInterval(() => setUp((u) => !u), 500);
    return () => clearInterval(id);
  }, [enabled, reduce]);
  return enabled && !reduce && up ? -snapArtScale(5) : 0;
}

type Props = {
  sprite: SpriteRef;
  /** Wanted points per art pixel. Defaults to 4. */
  scale?: number;
  /** Largest width or height in points; the scale shrinks to fit. */
  maxWidth?: number;
  maxHeight?: number;
  bob?: boolean;
  /** Grey silhouette, e.g. for stages not reached yet. */
  tint?: string;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
};

export function Sprite({ sprite, scale = 4, maxWidth, maxHeight, bob = false, tint, style, accessibilityLabel }: Props) {
  const art = artSize(sprite);
  let desired = scale;
  if (maxWidth) desired = Math.min(desired, maxWidth / art.w);
  if (maxHeight) desired = Math.min(desired, maxHeight / art.h);
  const s = snapArtScale(desired, maxWidth || maxHeight ? 'fit' : 'nearest');
  const offset = useBob(bob);
  const width = art.w * s;
  const height = art.h * s;
  return (
    <View style={[{ width, height }, style]} accessible={!!accessibilityLabel} accessibilityLabel={accessibilityLabel} accessibilityRole="image">
      <Image
        source={sprite.source}
        style={{ width, height, transform: [{ translateY: offset }], tintColor: tint }}
        resizeMode="stretch"
        fadeDuration={0}
      />
    </View>
  );
}

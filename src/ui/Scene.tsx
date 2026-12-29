import { useMemo, useState, type ReactNode } from 'react';
import { Animated, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SCENE, sitsInNest, sprite, spriteNames } from '@/content/artPack';
import { stageOf } from '@/content/dragons';
import type { Daytime } from '@/domain/daytime';
import { radius, type ThemeName } from '@/theme';
import { FixedTheme, makeStyles } from '@/ui/theme';
import { NestPager, type NestPagerProps } from './NestPager';
import { snapArtScale, Sprite } from './Sprite';

type Props = Pick<NestPagerProps, 'dragons' | 'index' | 'onIndexChange' | 'onHold'> & {
  at: Daytime;
  /** Content over the sky, e.g. the name. */
  overlay?: ReactNode;
  /** Content on the grass, just above the panel. */
  footer?: ReactNode;
  /** Height the panel and the tab bar need under the picture. */
  panel: number;
};

/** The colours of what lies on the picture: light text only reads on the night sky. */
export const skyTheme = (at: Daytime): ThemeName => (at === 'night' ? 'dark' : 'light');

/** On a tall phone the picture is a little wider than the screen, so the dragon is bigger. */
const ZOOM = 1.18;
const TALL = 780;
/** The nest ends here; below is only grass, which the panel may cover. */
const GROUND = 0.89;
/** At most this much sky goes on a low phone, so the horns stay in the picture. */
const MAX_CROP = 0.16;

/**
 * How visible the nest is at every scroll position: there for the small ones, gone for the big
 * ones, and fading while the user swipes between the two.
 */
function useNestOpacity(scrollX: Animated.Value, inNest: readonly boolean[], width: number) {
  const pattern = inNest.map(Number).join();
  return useMemo(() => {
    const steps = pattern.split(',').map(Number);
    if (steps.length < 2) return steps[0];
    return scrollX.interpolate({ inputRange: steps.map((_, i) => i * width), outputRange: steps, extrapolate: 'clamp' });
  }, [scrollX, pattern, width]);
}

/** The hill, the nest, then the eggs and dragons to swipe through, then the nest's front rim. Put a Sheet right after it. */
export function NestScene({ at, dragons, index, onIndexChange, onHold, overlay, footer, panel }: Props) {
  const styles = useStyles();
  const { width, height } = useWindowDimensions();
  const s = snapArtScale((width * (height >= TALL ? ZOOM : 1)) / SCENE.width, 'nearest');
  const w = SCENE.width * s;
  const h = SCENE.height * s;
  const middle = SCENE.centerX * s;
  const crop = Math.max(0, Math.min(h * MAX_CROP, h * GROUND - (height - panel)));
  const left = Math.min(0, Math.max(width - w, width / 2 - middle));
  const picture = { position: 'absolute', top: -crop, left, width: w, height: h } as const;
  const [scrollX] = useState(() => new Animated.Value(index * width));
  // Without any dragon the empty nest shows.
  const nest = useNestOpacity(scrollX, dragons.length ? dragons.map((d) => sitsInNest(stageOf(d))) : [true], width);
  return (
    <View style={[styles.wrap, { height: h * GROUND - crop + radius.sheet }]}>
      <View style={picture}>
        <Sprite sprite={sprite(spriteNames.sceneGround(at))} scale={s} style={StyleSheet.absoluteFill} />
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: nest }]}>
          <Sprite sprite={sprite(spriteNames.sceneNest(at))} scale={s} style={StyleSheet.absoluteFill} />
        </Animated.View>
      </View>
      {dragons.length ? (
        <NestPager
          dragons={dragons}
          index={index}
          onIndexChange={onIndexChange}
          onHold={onHold}
          width={width}
          scale={s}
          center={left + middle}
          scrollX={scrollX}
          style={{ position: 'absolute', top: -crop, left: 0, width, height: h }}
        />
      ) : null}
      {/* The rim is drawn over the dragons, but lets the finger through to them. */}
      <Animated.View style={[picture, { opacity: nest }]} pointerEvents="none">
        <Sprite sprite={sprite(spriteNames.sceneNestFront(at))} scale={s} style={StyleSheet.absoluteFill} />
      </Animated.View>
      <FixedTheme name={skyTheme(at)}>
        {overlay ? (
          <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
            {overlay}
          </View>
        ) : null}
        {footer ? (
          <View style={styles.footer} pointerEvents="box-none">
            {footer}
          </View>
        ) : null}
      </FixedTheme>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  wrap: { width: '100%', backgroundColor: colors.sky, overflow: 'hidden' },
  footer: { position: 'absolute', left: 0, right: 0, bottom: radius.sheet + 6, alignItems: 'center' },
}));

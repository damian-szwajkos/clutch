import type { ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { SCENE, sprite, spriteNames } from '@/content/artPack';
import { radius } from '@/theme';
import { makeStyles, useTheme } from '@/ui/theme';
import { NestPager, type NestPagerProps } from './NestPager';
import { snapArtScale, Sprite } from './Sprite';

type Props = Pick<NestPagerProps, 'dragons' | 'index' | 'onIndexChange' | 'onHold'> & {
  /** Content over the sky, e.g. the name. */
  overlay?: ReactNode;
  /** Content on the grass, just above the panel. */
  footer?: ReactNode;
  /** Height the panel and the tab bar need under the picture. */
  panel: number;
};

/** On a tall phone the picture is a little wider than the screen, so the dragon is bigger. */
const ZOOM = 1.18;
const TALL = 780;
/** The nest ends here; below is only grass, which the panel may cover. */
const GROUND = 0.89;
/** At most this much sky goes on a low phone, so the horns stay in the picture. */
const MAX_CROP = 0.16;

/** The nest, then the eggs and dragons to swipe through, then the nest's front rim. Put a Sheet right after it. */
export function NestScene({ dragons, index, onIndexChange, onHold, overlay, footer, panel }: Props) {
  const styles = useStyles();
  const night = useTheme().theme === 'dark';
  const { width, height } = useWindowDimensions();
  const s = snapArtScale((width * (height >= TALL ? ZOOM : 1)) / SCENE.width, 'nearest');
  const w = SCENE.width * s;
  const h = SCENE.height * s;
  const middle = SCENE.centerX * s;
  const crop = Math.max(0, Math.min(h * MAX_CROP, h * GROUND - (height - panel)));
  const left = Math.min(0, Math.max(width - w, width / 2 - middle));
  const picture = { position: 'absolute', top: -crop, left, width: w, height: h } as const;
  return (
    <View style={[styles.wrap, { height: h * GROUND - crop + radius.sheet }]}>
      <View style={picture}>
        <Sprite sprite={sprite(night ? spriteNames.sceneNestNight : spriteNames.sceneNest)} scale={s} style={StyleSheet.absoluteFill} />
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
          restY={SCENE.restY * s}
          style={{ position: 'absolute', top: -crop, left: 0, width, height: h }}
        />
      ) : null}
      {/* The rim is drawn over the dragons, but lets the finger through to them. */}
      <View style={picture} pointerEvents="none">
        <Sprite sprite={sprite(night ? spriteNames.sceneNestNightFront : spriteNames.sceneNestFront)} scale={s} style={StyleSheet.absoluteFill} />
      </View>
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
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  wrap: { width: '100%', backgroundColor: colors.sky, overflow: 'hidden' },
  footer: { position: 'absolute', left: 0, right: 0, bottom: radius.sheet + 6, alignItems: 'center' },
}));

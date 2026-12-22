import type { ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { SCENE, sprite, spriteNames, type SpriteRef } from '@/content/artPack';
import type { Stage } from '@/domain/progress';
import { colors, radius } from '@/theme';
import { snapArtScale, Sprite } from './Sprite';

type Props = {
  subject: SpriteRef | null;
  stage: Stage;
  /** Content over the sky, e.g. the name. */
  overlay?: ReactNode;
  /** Height the panel and the tab bar need under the picture. */
  panel: number;
  bob?: boolean;
  accessibilityLabel?: string;
};

/** On a tall phone the picture is a little wider than the screen, so the dragon is bigger. */
const ZOOM = 1.18;
const TALL = 780;
/** The nest ends here; below is only grass, which the panel may cover. */
const GROUND = 0.89;
/** At most this much sky goes on a low phone, so the horns stay in the picture. */
const MAX_CROP = 0.16;

/** The nest, then the egg or dragon, then the nest's front rim. Put a Sheet right after it. */
export function NestScene({ subject, stage, overlay, panel, bob = true, accessibilityLabel }: Props) {
  const { width, height } = useWindowDimensions();
  const s = snapArtScale((width * (height >= TALL ? ZOOM : 1)) / SCENE.width, 'nearest');
  const w = SCENE.width * s;
  const h = SCENE.height * s;
  const middle = SCENE.centerX * s;
  const crop = Math.max(0, Math.min(h * MAX_CROP, h * GROUND - (height - panel)));
  return (
    <View style={[styles.wrap, { height: h * GROUND - crop + radius.sheet }]}>
      <View style={{ position: 'absolute', top: -crop, left: Math.min(0, Math.max(width - w, width / 2 - middle)), width: w, height: h }}>
        <Sprite sprite={sprite(spriteNames.sceneNest)} scale={s} style={StyleSheet.absoluteFill} />
        {subject ? (
          <View style={[styles.subject, { top: 0, height: SCENE.restY * s, left: middle - w / 2, width: w }]} pointerEvents="none">
            <Sprite sprite={subject} scale={s * SCENE.subjectScale[stage]} bob={bob} accessibilityLabel={accessibilityLabel} />
          </View>
        ) : null}
        <Sprite sprite={sprite(spriteNames.sceneNestFront)} scale={s} style={StyleSheet.absoluteFill} />
      </View>
      {overlay ? <View style={StyleSheet.absoluteFill}>{overlay}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: '100%', backgroundColor: colors.sky, overflow: 'hidden' },
  subject: { position: 'absolute', alignItems: 'center', justifyContent: 'flex-end' },
});

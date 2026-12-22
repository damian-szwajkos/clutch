import type { ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { SCENE, sprite, spriteNames, type SpriteRef } from '@/content/artPack';
import type { Stage } from '@/domain/progress';
import { colors } from '@/theme';
import { snapArtScale, Sprite } from './Sprite';

type Props = {
  subject: SpriteRef | null;
  stage: Stage;
  /** Content over the sky, e.g. the name. */
  overlay?: ReactNode;
  bob?: boolean;
  accessibilityLabel?: string;
};

/** The nest, then the egg or dragon, then the nest's front rim. Fills the width. */
export function NestScene({ subject, stage, overlay, bob = true, accessibilityLabel }: Props) {
  const { width } = useWindowDimensions();
  const s = snapArtScale(width / SCENE.width, 'fit');
  const w = SCENE.width * s;
  const h = SCENE.height * s;
  const middle = SCENE.centerX * s;
  return (
    <View style={[styles.wrap, { height: h }]}>
      <View style={{ width: w, height: h }}>
        <Sprite sprite={sprite(spriteNames.sceneNest)} scale={s} style={StyleSheet.absoluteFill} />
        {subject ? (
          <View style={[styles.subject, { top: 0, height: SCENE.restY * s, left: middle - w / 2, width: w }]} pointerEvents="none">
            <Sprite
              sprite={subject}
              scale={s * SCENE.subjectScale[stage]}
              bob={bob}
              accessibilityLabel={accessibilityLabel}
            />
          </View>
        ) : null}
        <Sprite sprite={sprite(spriteNames.sceneNestFront)} scale={s} style={StyleSheet.absoluteFill} />
        {overlay ? <View style={StyleSheet.absoluteFill}>{overlay}</View> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: '100%', alignItems: 'center', backgroundColor: colors.sky, overflow: 'hidden' },
  subject: { position: 'absolute', alignItems: 'center', justifyContent: 'flex-end' },
});

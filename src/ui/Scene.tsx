import type { ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { SCENE, sprite, spriteNames, type SpriteRef } from '@/content/artPack';
import { colors } from '@/theme';
import { snapArtScale, Sprite } from './Sprite';

type Props = {
  subject: SpriteRef | null;
  isEgg: boolean;
  /** Content over the sky, e.g. the name. */
  overlay?: ReactNode;
  bob?: boolean;
  accessibilityLabel?: string;
};

/** Sky, then the egg or dragon, then the nest in front. Fills the width. */
export function NestScene({ subject, isEgg, overlay, bob = true, accessibilityLabel }: Props) {
  const { width } = useWindowDimensions();
  const s = snapArtScale(width / SCENE.width, 'fit');
  const w = SCENE.width * s;
  const h = SCENE.height * s;
  const restY = (isEgg ? SCENE.restY.egg : SCENE.restY.dragon) * s;
  return (
    <View style={[styles.wrap, { height: h }]}>
      <View style={{ width: w, height: h }}>
        <Sprite sprite={sprite(spriteNames.sceneSky)} scale={s} style={StyleSheet.absoluteFill} />
        {subject ? (
          <View style={[styles.subject, { top: 0, height: restY }]} pointerEvents="none">
            <Sprite
              sprite={subject}
              scale={s * 0.8}
              maxWidth={w * 0.75}
              maxHeight={h * 0.62}
              bob={bob}
              accessibilityLabel={accessibilityLabel}
            />
          </View>
        ) : null}
        <Sprite sprite={sprite(spriteNames.sceneNest)} scale={s} style={StyleSheet.absoluteFill} />
        {overlay ? <View style={StyleSheet.absoluteFill}>{overlay}</View> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: '100%', alignItems: 'center', backgroundColor: colors.sky, overflow: 'hidden' },
  subject: { position: 'absolute', left: 0, right: 0, alignItems: 'center', justifyContent: 'flex-end' },
});

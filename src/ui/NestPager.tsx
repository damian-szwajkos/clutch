import { useLayoutEffect, useRef, useState, type ComponentRef } from 'react';
import { Animated, Image, Pressable, ScrollView, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent, type StyleProp, type ViewStyle } from 'react-native';
import { artSize, SCENE, sitsInNest, sprite, spriteNames } from '@/content/artPack';
import { labelOf, lookSprite, stageOf } from '@/content/dragons';
import { t } from '@/content/texts';
import type { Dragon } from '@/db/repo';
import { Sprite } from './Sprite';

export type NestPagerProps = {
  dragons: readonly Dragon[];
  /** The one in the nest. */
  index: number;
  /** The user swiped to another one. */
  onIndexChange: (index: number) => void;
  onHold?: () => void;
  width: number;
  /** Points per art pixel of the scene. */
  scale: number;
  /** Middle of the nest, from the left of the screen. */
  center: number;
  /** How far the pages are scrolled, for the nest behind them. */
  scrollX: Animated.Value;
  style?: StyleProp<ViewStyle>;
};

/** One page per dragon, over a nest and a hill that stand still. */
export function NestPager({ dragons, index, onIndexChange, onHold, width, scale, center, scrollX, style }: NestPagerProps) {
  const ref = useRef<ComponentRef<typeof ScrollView>>(null);
  /** The page on screen. */
  const page = useRef(index);
  /** Only a swipe may change the dragon, not a scroll from a change in the list or the layout. */
  const swiping = useRef(false);
  /** Never changes: a new value would pull the page back while the user swipes on. */
  const [startAt] = useState({ x: index * width, y: 0 });
  const several = dragons.length > 1;

  const show = () => {
    swiping.current = false;
    page.current = index;
    ref.current?.scrollTo({ x: index * width, animated: false });
    // A scroll to where the page already is sends no event.
    scrollX.setValue(index * width);
  };

  // Another dragon came into the nest without a swipe: a tap on an egg, the picker, the Dragons tab.
  // Before the screen is drawn, so the old one never shows under the new name.
  useLayoutEffect(() => {
    if (page.current !== index) show();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  const settle = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!swiping.current) return;
    const x = e.nativeEvent.contentOffset.x / width;
    const next = Math.round(x);
    if (Math.abs(x - next) * width > 1 || next === page.current || !dragons[next]) return;
    page.current = next;
    onIndexChange(next);
  };

  const step = (by: number) => {
    if (dragons[index + by]) onIndexChange(index + by);
  };

  return (
    <Animated.ScrollView
      ref={ref}
      horizontal
      pagingEnabled
      scrollEnabled={several}
      showsHorizontalScrollIndicator={false}
      scrollEventThrottle={16}
      contentOffset={startAt}
      onContentSizeChange={() => show()}
      onScrollBeginDrag={() => {
        swiping.current = true;
      }}
      onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], { useNativeDriver: true, listener: settle })}
      onMomentumScrollEnd={settle}
      style={style}
    >
      {dragons.map((d, i) => {
        const here = i === index;
        const w = SCENE.width * scale;
        const stage = stageOf(d);
        const inNest = sitsInNest(stage);
        const art = scale * SCENE.subjectScale[stage];
        const shadow = artSize(lookSprite(d)).w * art;
        return (
          <Pressable
            key={d.id}
            onLongPress={several ? onHold : undefined}
            style={{ width, height: '100%' }}
            accessible={here}
            accessibilityElementsHidden={!here}
            importantForAccessibility={here ? 'yes' : 'no-hide-descendants'}
            accessibilityLabel={labelOf(d)}
            accessibilityRole={several ? 'adjustable' : 'image'}
            accessibilityHint={several ? t.nest.switchHint : undefined}
            accessibilityActions={several ? [{ name: 'increment' }, { name: 'decrement' }] : undefined}
            onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
          >
            {/* All of them stay loaded: the picker can jump to any, and it has to be there at once. */}
            <View style={[styles.subject, { height: (inNest ? SCENE.restY : SCENE.groundY) * scale, left: center - w / 2, width: w }]} pointerEvents="none">
              {inNest ? null : <Image source={sprite(spriteNames.sceneShadow).source} style={[styles.shadow, { width: shadow, height: shadow / 5, bottom: -shadow / 12 }]} resizeMode="stretch" />}
              <Sprite sprite={lookSprite(d)} scale={art} alive={here} />
            </View>
          </Pressable>
        );
      })}
    </Animated.ScrollView>
  );
}

const styles = StyleSheet.create({
  shadow: { position: 'absolute' },
  subject: { position: 'absolute', top: 0, alignItems: 'center', justifyContent: 'flex-end' },
});

import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent, type StyleProp, type ViewStyle } from 'react-native';
import { SCENE } from '@/content/artPack';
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
  /** Where feet and eggs rest, from the top. */
  restY: number;
  style?: StyleProp<ViewStyle>;
};

/** One page per dragon, over a nest that stands still. */
export function NestPager({ dragons, index, onIndexChange, onHold, width, scale, center, restY, style }: NestPagerProps) {
  const ref = useRef<ComponentRef<typeof ScrollView>>(null);
  /** The page on screen. */
  const page = useRef(index);
  /** Only a swipe may change the dragon, not a scroll from a change in the list or the layout. */
  const swiping = useRef(false);
  /** Never changes: a new value would pull the page back while the user swipes on. */
  const [startAt] = useState({ x: index * width, y: 0 });
  const several = dragons.length > 1;

  const show = (animated: boolean) => {
    swiping.current = false;
    page.current = index;
    ref.current?.scrollTo({ x: index * width, animated });
  };

  // Another dragon came into the nest without a swipe: a tap on an egg, the picker, the Dragons tab.
  useEffect(() => {
    if (page.current !== index) show(false);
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
    <ScrollView
      ref={ref}
      horizontal
      pagingEnabled
      scrollEnabled={several}
      showsHorizontalScrollIndicator={false}
      scrollEventThrottle={16}
      contentOffset={startAt}
      onContentSizeChange={() => show(false)}
      onScrollBeginDrag={() => {
        swiping.current = true;
      }}
      onScroll={settle}
      onMomentumScrollEnd={settle}
      style={style}
    >
      {dragons.map((d, i) => {
        const here = i === index;
        const w = SCENE.width * scale;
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
            {/* Only the neighbours can come into view with one swipe. */}
            {Math.abs(i - index) <= 1 ? (
              <View style={[styles.subject, { height: restY, left: center - w / 2, width: w }]} pointerEvents="none">
                <Sprite sprite={lookSprite(d)} scale={scale * SCENE.subjectScale[stageOf(d)]} alive={here} />
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  subject: { position: 'absolute', top: 0, alignItems: 'center', justifyContent: 'flex-end' },
});

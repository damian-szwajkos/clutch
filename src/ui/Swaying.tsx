import { useEffect, useRef } from 'react';
import { Animated, Easing, type ImageSourcePropType } from 'react-native';

type Props = { source: ImageSourcePropType; rocks: boolean; alive: boolean; width: number; height: number };

const turn = (value: Animated.Value, toValue: number, duration: number) =>
  Animated.timing(value, { toValue, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: true });

/** For pictures without animations: an egg rocks now and then, anything else breathes. The same image view stays when `alive` changes. */
export function Swaying({ source, rocks, alive, width, height }: Props) {
  const value = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!alive) return;
    const motion = Animated.loop(
      rocks
        ? Animated.sequence([
            Animated.delay(2600),
            turn(value, 1, 130),
            turn(value, -1, 220),
            turn(value, 0.7, 200),
            turn(value, -0.4, 180),
            turn(value, 0, 160),
          ])
        : Animated.sequence([turn(value, 1, 1500), turn(value, 0, 1700)]),
    );
    motion.start();
    return () => {
      motion.stop();
      value.setValue(0);
    };
  }, [alive, rocks, value]);

  const transform = rocks
    ? [{ rotate: value.interpolate({ inputRange: [-1, 1], outputRange: ['-4deg', '4deg'] }) }]
    : [{ scaleY: value.interpolate({ inputRange: [0, 1], outputRange: [1, 1.025] }) }];

  return <Animated.Image source={source} style={{ width, height, transformOrigin: 'bottom', transform }} resizeMode="stretch" fadeDuration={0} />;
}

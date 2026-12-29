import { useIsFocused } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Image, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import type { MoveSheet } from '@/content/moves.generated';
import { nextMove, startIdle, type Move } from '@/domain/idle';

type Props = {
  still: ImageSourcePropType;
  moves: Record<Move, MoveSheet>;
  /** Only the still picture shows while this is off. */
  alive: boolean;
  /** Size of the still picture on the screen. Wings and fire may reach outside it. */
  width: number;
  height: number;
};

const ORDER: readonly Move[] = ['idle', 'wings', 'fire'];
/** The sheets are a touch softer than the still picture, so they fade in over it. */
const FADE_IN = 220;

/**
 * A living dragon. The still picture always stays mounted: a new image view is
 * empty until its picture is decoded, and that would show as a flicker.
 */
export function Moves({ still, moves, alive, width, height }: Props) {
  const [covered, setCovered] = useState(false);
  return (
    <View style={{ width, height }}>
      <Image source={still} style={{ width, height, opacity: alive && covered ? 0 : 1 }} resizeMode="stretch" fadeDuration={0} />
      {alive ? <Sheets moves={moves} width={width} height={height} onCover={setCovered} /> : null}
    </View>
  );
}

type SheetsProps = Pick<Props, 'moves' | 'width' | 'height'> & {
  /** True once the sheets hide the still picture completely, false when they go. */
  onCover: (covered: boolean) => void;
};

/** Every move starts and ends in the pose of the still picture, so they follow each other without a jump. */
function Sheets({ moves, width, height, onCover }: SheetsProps) {
  const focused = useIsFocused();
  const [now, setNow] = useState<{ move: Move; frame: number }>({ move: 'idle', frame: 0 });
  const [ready, setReady] = useState<readonly Move[]>([]);
  const readyRef = useRef(ready);
  const state = useRef(startIdle(Math.random()));
  const frame = useRef(0);
  const [opacity] = useState(() => new Animated.Value(0));
  const [shown, setShown] = useState(false);

  const canShow = ready.includes('idle');
  const playing = focused && shown;
  const { move } = now;
  const { frames, ms } = moves[move];

  useEffect(() => {
    if (!canShow) return;
    const fade = Animated.timing(opacity, { toValue: 1, duration: FADE_IN, useNativeDriver: true });
    fade.start(({ finished }) => {
      if (!finished) return;
      setShown(true);
      onCover(true);
    });
    return () => {
      fade.stop();
      onCover(false);
    };
  }, [canShow, opacity, onCover]);

  // One timer per move, because each has its own speed.
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => {
      frame.current += 1;
      if (frame.current >= frames) {
        const next = nextMove(state.current, Math.random);
        // Not loaded yet: breathe once more.
        if (readyRef.current.includes(next.move)) state.current = next;
        frame.current = 0;
      }
      setNow({ move: state.current.move, frame: frame.current });
    }, ms / frames);
    return () => clearInterval(id);
  }, [playing, move, frames, ms]);

  const loaded = (m: Move) => {
    if (readyRef.current.includes(m)) return;
    readyRef.current = [...readyRef.current, m];
    setReady(readyRef.current);
  };

  return (
    <Animated.View style={[StyleSheet.absoluteFill, { opacity }]}>
      {ORDER.map((m) => {
        // The big moves load after the first one shows.
        if (m !== 'idle' && !shown) return null;
        const s = moves[m];
        const w = s.w * width;
        const h = s.h * height;
        const at = m === move ? now.frame : 0;
        return (
          <View key={m} style={[styles.window, { left: s.x * width, top: s.y * height, width: w, height: h, opacity: m === move && ready.includes(m) ? 1 : 0 }]}>
            <Image
              source={s.source}
              onLoad={() => loaded(m)}
              resizeMode="stretch"
              fadeDuration={0}
              style={{ width: w * s.cols, height: h * s.rows, transform: [{ translateX: -(at % s.cols) * w }, { translateY: -Math.floor(at / s.cols) * h }] }}
            />
          </View>
        );
      })}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  window: { position: 'absolute', overflow: 'hidden' },
});

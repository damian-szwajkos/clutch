import { useEffect } from 'react';
import { AppState } from 'react-native';
import ClutchNative from 'clutch-native';
import { useClutch } from '@/state/ClutchProvider';
import { useTestSpeed } from './dev';

/**
 * Developer builds only. Speeds up a running session by asking the native side,
 * which owns the session, to skip ahead once a second. Works while Clutch is
 * open; behind another app the session goes on in real time from where it was.
 */
export function TestSpeedRunner() {
  const { tap, sync } = useClutch();
  const speed = useTestSpeed();
  const active = tap.kind === 'running' && speed > 1;

  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => {
      if (AppState.currentState !== 'active') return;
      ClutchNative.debugSkip((speed - 1) * 1000, false);
      sync();
    }, 1000);
    // Leaving the app: move the end of the block and the notification too.
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'background') ClutchNative.debugSkip(0, true);
    });
    return () => {
      clearInterval(id);
      sub.remove();
      ClutchNative.debugSkip(0, true);
    };
  }, [active, speed, sync]);

  return null;
}

import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { daytimeAt, type Daytime } from '@/domain/daytime';
import { useTestDaytime } from './dev';

const CHECK_EVERY_MS = 30_000;

/** The time of day now. Changes while the app is open, and right when it comes back. */
export function useDaytime(): Daytime {
  const test = useTestDaytime();
  const [daytime, setDaytime] = useState(() => daytimeAt(new Date()));
  useEffect(() => {
    const check = () => setDaytime(daytimeAt(new Date()));
    const id = setInterval(check, CHECK_EVERY_MS);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && check());
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, []);
  return test ?? daytime;
}

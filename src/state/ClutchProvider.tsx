import * as Crypto from 'expo-crypto';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from 'react';
import { AppState, Platform } from 'react-native';
import ClutchNative from 'clutch-native';
import { KIND_IDS, whoOf } from '@/content/dragons';
import { t } from '@/content/texts';
import * as repo from '@/db/repo';
import type { Dragon } from '@/db/repo';
import { parseEggPayload } from '@/domain/egg';
import { ownFocusTypes, parseFocusTypes } from '@/domain/focusTypes';
import { initialTapState, reduceTap, type TapEffect, type TapEvent, type TapState } from '@/domain/session';
import { scanEgg } from '@/nfc/eggTag';
import { collectFinished, endEarly, pause, resume, startFocus } from '@/session/events';

export type Notice = { id: number; text: string };

type Ctx = {
  ready: boolean;
  dragons: Dragon[];
  current: Dragon | null;
  /** What dragons can train for besides the built-in types: the user's own words. */
  focusTypes: string[];
  setupDone: boolean;
  tap: TapState;
  notice: Notice | null;
  /** iOS secret for Shortcuts links. */
  shortcutKey: string | null;
  dispatch: (e: TapEvent) => void;
  /** A tag payload from any source: the system (Android), a scan (iOS), a Shortcuts link, or a developer fake tap. */
  handlePayload: (raw: string) => Promise<void>;
  /** iOS: open the scan sheet. Android: explain where to hold the phone. */
  scan: () => Promise<void>;
  /** Start the countdown for a dragon without a tap (e.g. "Start the first session"). */
  begin: (dragonId: string) => void;
  setCurrent: (dragonId: string) => Promise<void>;
  completeSetup: () => Promise<void>;
  refresh: () => Promise<void>;
  /** Open the reward screen if a finished session has not been shown yet. */
  showRewards: () => Promise<void>;
  /** Ask the native side what is running. */
  sync: () => void;
  say: (text: string) => void;
  clearNotice: () => void;
};

const ClutchContext = createContext<Ctx | null>(null);

export function useClutch(): Ctx {
  const ctx = useContext(ClutchContext);
  if (!ctx) throw new Error('useClutch outside ClutchProvider');
  return ctx;
}

export function ClutchProvider({ children }: PropsWithChildren) {
  const [ready, setReady] = useState(false);
  const [dragons, setDragons] = useState<Dragon[]>([]);
  const [focusTypes, setFocusTypes] = useState<string[]>([]);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [setupDone, setSetupDone] = useState(false);
  const [shortcutKey, setShortcutKey] = useState<string | null>(null);
  const [tap, setTap] = useState<TapState>(initialTapState);
  const [notice, setNotice] = useState<Notice | null>(null);

  // Refs so native callbacks always see the latest values.
  const tapRef = useRef<TapState>(initialTapState);
  const dragonsRef = useRef<Dragon[]>([]);
  const setupRef = useRef(false);
  const kindByEgg = useRef(new Map<string, string>());
  const collecting = useRef<Promise<void>>(Promise.resolve());
  const collectRef = useRef<() => Promise<void>>(async () => {});
  const pendingConnect = useRef<{ eggId: string; kind: string } | null>(null);

  const say = useCallback((text: string) => setNotice({ id: Date.now(), text }), []);
  const clearNotice = useCallback(() => setNotice(null), []);

  const refresh = useCallback(async () => {
    const [list, cur, setup, key, types] = await Promise.all([
      repo.listDragons(),
      repo.getSetting('current_dragon_id'),
      repo.getSetting('setup_done'),
      repo.getSetting('shortcut_key'),
      repo.getSetting('focus_types'),
    ]);
    dragonsRef.current = list;
    setupRef.current = setup === '1';
    setDragons(list);
    setFocusTypes(ownFocusTypes(parseFocusTypes(types), list.map((d) => d.sessionType)));
    setSetupDone(setup === '1');
    setCurrentId(cur && list.some((d) => d.id === cur) ? cur : (list.at(-1)?.id ?? null));
    if (!key && Platform.OS === 'ios') {
      const fresh = Crypto.randomUUID().replace(/-/g, '').slice(0, 16);
      await repo.setSetting('shortcut_key', fresh);
      setShortcutKey(fresh);
    } else {
      setShortcutKey(key);
    }
  }, []);

  const setCurrent = useCallback(async (dragonId: string) => {
    await repo.setSetting('current_dragon_id', dragonId);
    setCurrentId(dragonId);
  }, []);

  const tapContext = useCallback(
    () => ({
      setupDone: setupRef.current,
      findEgg: (eggId: string) => {
        const d = dragonsRef.current.find((x) => x.eggId === eggId);
        return d ? { dragonId: d.id, defaultMinutes: d.defaultMinutes } : null;
      },
    }),
    [],
  );

  const syncNative = useCallback(() => {
    const active = ClutchNative.getActiveSession();
    const running = active
      ? {
          dragonId: active.dragonId,
          endsAt: active.endsAt,
          pausedUntil: active.pausedUntil ?? null,
          pauseLeftMs: active.pauseLeftMs,
          eggId: dragonsRef.current.find((d) => d.id === active.dragonId)?.eggId ?? null,
        }
      : null;
    const wasRunning = tapRef.current.kind === 'running';
    const r = reduceTap(tapRef.current, { type: 'sync', running }, tapContext());
    tapRef.current = r.state;
    setTap(r.state);
    // It ended while Clutch was open. iOS sends no event for that, so collect here.
    if (wasRunning && !running) void collectRef.current();
  }, [tapContext]);

  const collectOnce = useCallback(async () => {
    const results = await collectFinished();
    // The reward goes first: the nest would send a new, unnamed dragon to Hatch.
    const unseen = await repo.unseenSessions();
    if (unseen.length) router.navigate('/reward');
    if (results.length) await refresh();
  }, [refresh]);

  /** The end of a session can be noticed twice at once, so collect in turn. */
  const collect = useCallback(() => {
    const next = collecting.current.catch(() => {}).then(collectOnce);
    collecting.current = next;
    return next;
  }, [collectOnce]);

  useEffect(() => {
    collectRef.current = collect;
  }, [collect]);

  // ---------- effects of the tap machine ----------

  const runEffect = useCallback(
    async (effect: TapEffect) => {
      switch (effect.type) {
        case 'none':
        case 'ignored':
          return;
        case 'connectEgg': {
          const kind = kindByEgg.current.get(effect.eggId) ?? KIND_IDS[0];
          const d = await repo.connectEgg(effect.eggId, kind);
          await repo.setSetting('current_dragon_id', d.id);
          await refresh();
          router.navigate('/');
          return;
        }
        case 'setupFirst': {
          const kind = kindByEgg.current.get(effect.eggId) ?? KIND_IDS[0];
          pendingConnect.current = { eggId: effect.eggId, kind };
          router.navigate('/setup');
          return;
        }
        case 'showCountdown':
          await setCurrent(effect.dragonId);
          router.navigate('/start');
          return;
        case 'countdownCancelled':
          router.navigate('/');
          return;
        case 'startSession': {
          const dragon = dragonsRef.current.find((d) => d.id === effect.dragonId);
          if (!dragon) return;
          try {
            await startFocus(dragon, effect.minutes);
            syncNative();
            router.replace('/focus');
          } catch {
            say(t.start.failed);
            syncNative();
            router.navigate('/');
          }
          return;
        }
        case 'askEndEarly':
          router.navigate('/focus');
          return;
        case 'endEarly':
          await endEarly();
          return;
        case 'pause':
          // The native side decides: show what it says, also if it refused.
          await pause().catch(() => false);
          syncNative();
          return;
        case 'resume':
          await resume().catch(() => false);
          syncNative();
          router.navigate('/focus');
          return;
        case 'busy': {
          const d = dragonsRef.current.find((x) => x.id === effect.dragonId);
          const minutes = Math.max(1, Math.ceil((effect.endsAt - Date.now()) / 60_000));
          say(t.tap.busy(d ? whoOf(d) : t.common.theEgg, minutes));
          return;
        }
      }
    },
    [refresh, say, setCurrent, syncNative],
  );

  const dispatch = useCallback(
    (event: TapEvent) => {
      const r = reduceTap(tapRef.current, event, tapContext());
      tapRef.current = r.state;
      setTap(r.state);
      void runEffect(r.effect);
    },
    [runEffect, tapContext],
  );

  const handlePayload = useCallback(
    async (raw: string) => {
      const parsed = parseEggPayload(raw, KIND_IDS);
      if (!parsed.ok) {
        say(
          parsed.reason === 'unsupported-version'
            ? t.tap.newerTag
            : parsed.reason === 'unknown-kind'
              ? t.tap.unknownKind
              : t.tap.unknownTag,
        );
        return;
      }
      kindByEgg.current.set(parsed.egg.eggId, parsed.egg.kind);
      // A tap can arrive before the first load finishes (cold start from a tag).
      if (!dragonsRef.current.length) await refresh();
      syncNative();
      dispatch({ type: 'tap', eggId: parsed.egg.eggId, at: Date.now() });
    },
    [dispatch, refresh, say, syncNative],
  );

  const takePending = useCallback(async () => {
    const raw = ClutchNative.takePendingEgg();
    if (raw) await handlePayload(raw);
  }, [handlePayload]);

  const scan = useCallback(async () => {
    if (ClutchNative.isFreeBuild()) {
      // No NFC in this build: the button acts as a tap with the egg that would be used.
      const state = tapRef.current;
      const id = state.kind === 'running' ? state.dragonId : currentId;
      const egg = dragonsRef.current.find((d) => d.id === id);
      if (egg) dispatch({ type: 'tap', eggId: egg.eggId, at: Date.now() });
      else router.navigate('/dev');
      return;
    }
    if (Platform.OS !== 'ios') {
      say(t.tap.hintBody);
      return;
    }
    const result = await scanEgg();
    if (result.kind === 'egg') await handlePayload(result.payload);
    else if (result.kind === 'not-an-egg') say(t.tap.unknownTag);
    else if (result.kind === 'unreadable') say(t.tap.unreadable);
  }, [currentId, dispatch, handlePayload, say]);

  const begin = useCallback(
    (dragonId: string) => {
      const d = dragonsRef.current.find((x) => x.id === dragonId);
      if (!d) return;
      dispatch({ type: 'tap', eggId: d.eggId, at: Date.now() });
    },
    [dispatch],
  );

  const completeSetup = useCallback(async () => {
    await repo.setSetting('setup_done', '1');
    setupRef.current = true;
    setSetupDone(true);
    const pending = pendingConnect.current;
    pendingConnect.current = null;
    if (pending) {
      const d = await repo.connectEgg(pending.eggId, pending.kind);
      await repo.setSetting('current_dragon_id', d.id);
    }
    await refresh();
    router.navigate('/');
  }, [refresh]);

  // ---------- lifecycle ----------

  useEffect(() => {
    let alive = true;
    (async () => {
      await refresh();
      if (!alive) return;
      syncNative();
      setReady(true);
      await collect();
      await takePending();
    })();
    return () => {
      alive = false;
    };
  }, [collect, refresh, syncNative, takePending]);

  useEffect(() => {
    const subs = [
      ClutchNative.addListener('onEggTapped', () => void takePending()),
      ClutchNative.addListener('onSessionFinished', () => {
        syncNative();
        void collect();
      }),
      AppState.addEventListener('change', (s) => {
        if (s !== 'active') return;
        syncNative();
        void collect();
        void takePending();
      }),
    ];
    return () => subs.forEach((s) => s.remove());
  }, [collect, syncNative, takePending]);

  // iOS Shortcuts automation: clutch://tap?egg=<payload>&key=<secret>.
  // The secret means a link in a browser can't start a session.
  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    const onUrl = (url: string | null) => {
      if (!url) return;
      const { hostname, path, queryParams } = Linking.parse(url);
      if ((hostname ?? path) !== 'tap') return;
      const egg = typeof queryParams?.egg === 'string' ? queryParams.egg : null;
      const key = typeof queryParams?.key === 'string' ? queryParams.key : null;
      if (egg && key && key === shortcutKey) void handlePayload(egg);
    };
    Linking.getInitialURL().then(onUrl);
    const sub = Linking.addEventListener('url', (e) => onUrl(e.url));
    return () => sub.remove();
  }, [handlePayload, shortcutKey]);

  // Countdown ticks.
  useEffect(() => {
    if (tap.kind !== 'countdown') return;
    const id = setInterval(() => dispatch({ type: 'countdownTick', at: Date.now() }), 200);
    return () => clearInterval(id);
  }, [tap.kind, dispatch]);

  const current = useMemo(() => dragons.find((d) => d.id === currentId) ?? null, [dragons, currentId]);

  const value: Ctx = {
    ready,
    dragons,
    current,
    focusTypes,
    setupDone,
    tap,
    notice,
    shortcutKey,
    dispatch,
    handlePayload,
    scan,
    begin,
    setCurrent,
    completeSetup,
    refresh,
    showRewards: collect,
    sync: syncNative,
    say,
    clearNotice,
  };

  return <ClutchContext.Provider value={value}>{children}</ClutchContext.Provider>;
}

/** Shortcuts link for an egg (iOS). */
export function shortcutLink(eggPayload: string, key: string): string {
  return `clutch://tap?egg=${encodeURIComponent(eggPayload)}&key=${encodeURIComponent(key)}`;
}

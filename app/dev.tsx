import * as Crypto from 'expo-crypto';
import { Redirect, router } from 'expo-router';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import ClutchNative, { type NativePermissions, type Outcome } from 'clutch-native';
import { KINDS, kindOf, STAGE_NAMES, stageOf } from '@/content/dragons';
import { t } from '@/content/texts';
import { resetDatabase } from '@/db/client';
import { getSetting, setSetting, unsentChanges, type Dragon } from '@/db/repo';
import { TEST_SPEEDS } from '@/domain/devtools';
import { encodeEggPayload, newEggId } from '@/domain/egg';
import { levelForXp } from '@/domain/progress';
import { STAGE_ORDER } from '@/domain/rules';
import { writeEgg } from '@/nfc/eggTag';
import { devAddHistory, devAddMinutes, devAddSamples, devJumpToStage, setTestSpeed, useTestSpeed } from '@/session/dev';
import { useClutch } from '@/state/ClutchProvider';
import { colors, space } from '@/theme';
import { PixelBox } from '@/ui/PixelBox';
import { PixelButton } from '@/ui/PixelButton';
import { Screen } from '@/ui/Screen';
import { T } from '@/ui/Text';

const SKIP_MINUTES = [1, 5, 10] as const;
const BOOST_MINUTES = [25, 100, 500] as const;
const OUTCOMES: readonly Outcome[] = ['completed', 'ended_early', 'interrupted'];
const LAST_SECONDS = 30;

const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
const nameOf = (d: Dragon) => d.name ?? `${kindOf(d.kind).name} ${d.eggId.slice(0, 4)}`;

/** Test panel, developer builds only: change time, XP, eggs and data by hand. */
export default function Dev() {
  const { dragons, current, tap, begin, setCurrent, handlePayload, refresh, showRewards, sync, say } = useClutch();
  const speed = useTestSpeed();
  const [log, setLog] = useState(() => ClutchNative.hello());
  const [forced, setForced] = useState<string | null>(null);
  const [perms, setPerms] = useState<NativePermissions | null>(null);
  const [busy, setBusy] = useState(false);
  const [unsent, setUnsent] = useState<{ dragons: number; sessions: number } | null>(null);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    getSetting('force_sex').then(setForced);
    ClutchNative.getPermissions().then(setPerms).catch(() => {});
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, []);

  // `dragons` is loaded again after every change, so this follows it.
  useEffect(() => {
    unsentChanges()
      .then((c) => setUnsent({ dragons: c.dragons.length, sessions: c.sessions.length }))
      .catch(() => {});
  }, [dragons]);

  /** One database change at a time. */
  const run = useCallback(
    async (work: () => Promise<void>) => {
      setBusy(true);
      try {
        await work();
        await refresh();
      } catch (e) {
        setLog(String(e instanceof Error ? e.message : e));
      } finally {
        setBusy(false);
      }
    },
    [refresh],
  );

  if (!__DEV__) return <Redirect href="/" />;

  const running = tap.kind === 'running' ? tap : null;
  const secondsLeft = running ? Math.max(0, Math.ceil((running.endsAt - now) / 1000)) : 0;
  const runningDragon = running ? dragons.find((d) => d.id === running.dragonId) : null;

  const skip = (ms: number) => {
    ClutchNative.debugSkip(ms, true);
    sync();
  };

  const write = async (kind: string) => {
    const payload = encodeEggPayload(kind, newEggId(Crypto.getRandomBytes(8)));
    try {
      const bytes = await writeEgg(payload);
      setLog(t.dev.written(payload, bytes));
    } catch (e) {
      setLog(String(e instanceof Error ? e.message : e));
    }
  };

  const setSex = async (value: 'm' | 'f' | null) => {
    await setSetting('force_sex', value);
    setForced(value);
  };

  /** Change a dragon, then leave the panel so its reward screens can play. */
  const grow = (work: () => Promise<void>) =>
    run(async () => {
      await work();
      close();
      await showRewards();
    });

  const confirmDelete = () =>
    Alert.alert(t.dev.resetTitle, t.dev.resetBody, [
      { text: t.common.cancel, style: 'cancel' },
      {
        text: t.dev.reset,
        style: 'destructive',
        onPress: () =>
          run(async () => {
            await resetDatabase();
            say(t.dev.resetDone);
          }),
      },
    ]);

  return (
    <Screen scroll>
      <View style={styles.header}>
        <T variant="pixel44" accessibilityRole="header">
          {t.dev.title}
        </T>
        <PixelButton small variant="quiet" label={t.dev.close} onPress={close} />
      </View>

      <Section title={t.dev.session}>
        <T variant="small">
          {running
            ? t.dev.running(runningDragon ? nameOf(runningDragon) : '?', Math.floor(secondsLeft / 60), secondsLeft % 60)
            : t.dev.notRunning}
        </T>
        {running?.pausedUntil && now < running.pausedUntil ? (
          <T variant="small">{t.dev.paused(Math.ceil((running.pausedUntil - now) / 1000))}</T>
        ) : null}
        {running && runningDragon ? (
          <PixelButton
            small
            label={t.dev.tapEgg}
            onPress={() => {
              close();
              begin(runningDragon.id);
            }}
          />
        ) : null}
        <T variant="label">{t.dev.speed}</T>
        <View style={styles.row}>
          {TEST_SPEEDS.map((s) => (
            <PixelButton
              key={s}
              small
              style={styles.flex}
              variant={speed === s ? 'primary' : 'quiet'}
              label={`${s}×`}
              onPress={() => setTestSpeed(s)}
            />
          ))}
        </View>
        {running ? (
          <>
            <T variant="label">{t.dev.skip}</T>
            <View style={styles.row}>
              {SKIP_MINUTES.map((m) => (
                <PixelButton key={m} small variant="quiet" style={styles.flex} label={t.dev.minutes(m)} onPress={() => skip(m * 60_000)} />
              ))}
            </View>
            <PixelButton
              small
              variant="quiet"
              disabled={secondsLeft <= LAST_SECONDS}
              label={t.dev.leaveSeconds(LAST_SECONDS)}
              onPress={() => {
                setTestSpeed(1);
                skip((secondsLeft - LAST_SECONDS) * 1000);
              }}
            />
            <T variant="small">{t.dev.leaveSecondsHint}</T>
            <T variant="label">{t.dev.endAs}</T>
            {OUTCOMES.map((o) => (
              <PixelButton
                key={o}
                small
                variant="quiet"
                label={t.dev.outcomes[o]}
                onPress={() => {
                  close();
                  ClutchNative.debugFinish(o);
                }}
              />
            ))}
          </>
        ) : current ? (
          <PixelButton
            small
            label={t.dev.start(nameOf(current))}
            onPress={() => {
              close();
              begin(current.id);
            }}
          />
        ) : null}
      </Section>

      <Section title={t.dev.dragon}>
        {dragons.length > 1 ? (
          <View style={styles.wrap}>
            {dragons.map((d) => (
              <PixelButton
                key={d.id}
                small
                variant={d.id === current?.id ? 'primary' : 'quiet'}
                label={nameOf(d)}
                onPress={() => setCurrent(d.id)}
              />
            ))}
          </View>
        ) : null}
        {current ? (
          <>
            <T variant="small">{t.dev.dragonNow(STAGE_NAMES[stageOf(current)], levelForXp(current.xp), current.xp)}</T>
            {running ? (
              <T variant="small">{t.dev.afterSession}</T>
            ) : (
              <>
                <T variant="label">{t.dev.jump}</T>
                {STAGE_ORDER.map((stage) => (
                  <PixelButton
                    key={stage}
                    small
                    variant="quiet"
                    disabled={busy}
                    label={stage === 'egg' ? t.dev.backToEgg : STAGE_NAMES[stage]}
                    onPress={() => grow(() => devJumpToStage(current, stage))}
                  />
                ))}
                <T variant="label">{t.dev.boost}</T>
                <View style={styles.row}>
                  {BOOST_MINUTES.map((m) => (
                    <PixelButton
                      key={m}
                      small
                      variant="quiet"
                      disabled={busy}
                      style={styles.flex}
                      label={`+${m * 10}`}
                      onPress={() => grow(() => devAddMinutes(current.id, m))}
                    />
                  ))}
                </View>
              </>
            )}
          </>
        ) : (
          <T variant="small">{t.dev.noDragon}</T>
        )}
        <T variant="label">{t.dev.forceSex}</T>
        <View style={styles.row}>
          {(['m', 'f', null] as const).map((v) => (
            <PixelButton
              key={String(v)}
              small
              variant={forced === v ? 'primary' : 'quiet'}
              style={styles.flex}
              label={v === null ? t.dev.sex.random : t.dev.sex[v]}
              onPress={() => setSex(v)}
            />
          ))}
        </View>
      </Section>

      <Section title={t.dev.eggs}>
        {dragons.map((d) => (
          <PixelButton
            key={d.id}
            small
            variant="quiet"
            label={t.dev.fakeTap(nameOf(d))}
            onPress={() => {
              close();
              void handlePayload(encodeEggPayload(d.kind, d.eggId));
            }}
          />
        ))}
        {KINDS.map((k) => (
          <PixelButton
            key={k.id}
            small
            variant="quiet"
            label={t.dev.fakeNewEgg(k.name)}
            onPress={() => {
              close();
              void handlePayload(encodeEggPayload(k.id, newEggId(Crypto.getRandomBytes(8))));
            }}
          />
        ))}
        {KINDS.map((k) => (
          <PixelButton key={k.id} small variant={k.ships ? 'primary' : 'quiet'} label={t.dev.write(k.name)} onPress={() => write(k.id)} />
        ))}
        <T variant="small">{log}</T>
      </Section>

      <Section title={t.dev.data}>
        {perms ? (
          <T variant="small">
            {t.dev.perms(
              perms.nfcAvailable && perms.nfcOn,
              perms.platform === 'ios' ? perms.screenTime : perms.usageAccess && perms.overlay,
              perms.notifications,
            )}
          </T>
        ) : null}
        <PixelButton small variant="quiet" label={t.dev.openSetup} onPress={() => router.push('/setup')} />
        <PixelButton small variant="quiet" disabled={busy || !!running} label={t.dev.samples} onPress={() => run(devAddSamples)} />
        <PixelButton
          small
          variant="quiet"
          disabled={busy || !!running || !dragons.length}
          label={t.dev.history}
          onPress={() => run(() => devAddHistory(dragons))}
        />
        <T variant="small">{t.dev.historyHint}</T>
        {unsent ? <T variant="small">{t.dev.account(unsent.dragons, unsent.sessions)}</T> : null}
        <PixelButton small variant="quiet" disabled={busy || !!running} label={t.dev.reset} onPress={confirmDelete} />
      </Section>
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <PixelBox background={colors.white} style={styles.box}>
      <T variant="pixel29" accessibilityRole="header">
        {title}
      </T>
      {children}
    </PixelBox>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  box: { padding: space.m, gap: space.s },
  row: { flexDirection: 'row', gap: space.s },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
  flex: { flex: 1 },
});

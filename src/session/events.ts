/**
 * Start, pause, early end and finish go through this one file.
 * (A later "living egg" can listen here without touching the screens.)
 */
import { Asset } from 'expo-asset';
import * as Crypto from 'expo-crypto';
import ClutchNative, { type FinishedSession, type SessionPlan } from 'clutch-native';
import { dragonName, lookSprite, whoOf } from '@/content/dragons';
import { t } from '@/content/texts';
import {
  blockListApps,
  effectiveBlockListId,
  getSetting,
  saveFinishedSession,
  type Dragon,
  type SaveResult,
} from '@/db/repo';
import { PAUSE_LIMIT_MS, type Sex } from '@/domain/rules';

async function spriteFileUri(dragon: Dragon): Promise<string | null> {
  try {
    const asset = Asset.fromModule(lookSprite(dragon).source);
    await asset.downloadAsync();
    return asset.localUri ?? null;
  } catch {
    return null;
  }
}

export async function startFocus(dragon: Dragon, minutes: number): Promise<SessionPlan> {
  const startedAt = Date.now();
  const session: SessionPlan = {
    id: Crypto.randomUUID(),
    dragonId: dragon.id,
    plannedMinutes: minutes,
    startedAt,
    endsAt: startedAt + minutes * 60_000,
  };
  const blockListId = effectiveBlockListId(dragon);
  const who = whoOf(dragon);
  const name = dragonName(dragon);
  await ClutchNative.startSession({
    session,
    blockListId,
    blockedPackages: await blockListApps(blockListId),
    blockScreen: {
      title: name ? t.block.title(name) : t.block.titleEgg,
      body: name ? t.block.body(name) : t.block.bodyEgg,
      button: t.block.button,
      spriteUri: await spriteFileUri(dragon),
    },
    runningNotice: { title: t.focus.runningNoticeTitle(who), body: t.focus.runningNoticeBody },
    finishNotice: { title: t.focus.finishNoticeTitle(minutes), body: t.focus.finishNoticeBody(who) },
    pausedNotice: { title: t.focus.pausedNoticeTitle(who), body: t.focus.pausedNoticeBody },
    resumeNotice: { title: t.focus.resumeNoticeTitle, body: t.focus.resumeNoticeBody(who) },
    pauseLimitMs: PAUSE_LIMIT_MS,
  });
  return session;
}

export async function endEarly(): Promise<void> {
  await ClutchNative.endSessionEarly();
}

export const pause = () => ClutchNative.pauseSession();
export const resume = () => ClutchNative.resumeSession();

/**
 * Save every finished session the native side holds, then confirm each one.
 * Saving is idempotent per session id, so a crash between the two steps
 * neither loses nor doubles XP.
 */
export async function collectFinished(): Promise<SaveResult[]> {
  const finished: FinishedSession[] = ClutchNative.takeFinishedSessions();
  const forced = (await getSetting('force_sex')) as Sex | null;
  const results: SaveResult[] = [];
  for (const f of finished) {
    const r = await saveFinishedSession(f, { random: Math.random(), forceSex: __DEV__ ? forced : null });
    ClutchNative.confirmSaved(f.id);
    results.push(r);
  }
  return results;
}

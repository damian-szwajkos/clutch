/**
 * Reading and writing egg stickers with react-native-nfc-manager.
 *
 * Android: taps are handled by the system (NfcEntryActivity in clutch-native),
 * so this file is only used to write stickers from the test panel.
 * iOS: the app reads eggs here with Core NFC when the user presses "Scan the egg".
 */
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import NfcManager, { Ndef, NfcError, NfcTech, type NdefRecord } from 'react-native-nfc-manager';
import { EGG_MIME_TYPE, ndefMessageSize, NTAG213_BYTES } from '@/domain/egg';
import { t } from '@/content/texts';

export const ANDROID_PACKAGE = Constants.expoConfig?.android?.package ?? 'app.clutch.focus';

let started: Promise<void> | null = null;
function ensureStarted() {
  started ??= NfcManager.start();
  return started;
}

export async function nfcSupported(): Promise<boolean> {
  try {
    return await NfcManager.isSupported();
  } catch {
    return false;
  }
}

const bytesToString = (b: number[] | string) =>
  typeof b === 'string' ? b : String.fromCharCode(...b.map((x) => x & 0xff));

const utf8Decode = (bytes: number[]) => {
  try {
    return decodeURIComponent(bytes.map((b) => `%${(b & 0xff).toString(16).padStart(2, '0')}`).join(''));
  } catch {
    return bytesToString(bytes);
  }
};

/** The egg payload in an NDEF message, or null if there is no Clutch record. */
export function eggPayloadFromRecords(records: NdefRecord[] | undefined): string | null {
  for (const r of records ?? []) {
    if (r.tnf === Ndef.TNF_MIME_MEDIA && bytesToString(r.type).toLowerCase() === EGG_MIME_TYPE) {
      return utf8Decode(r.payload);
    }
  }
  return null;
}

export type ScanResult =
  | { kind: 'egg'; payload: string }
  | { kind: 'not-an-egg' }
  /** A tag was there, but the connection broke every time. */
  | { kind: 'unreadable' }
  | { kind: 'cancelled' };

/** How often a broken read is tried again in one scan. Waiting for a tag doesn't count. */
export const MAX_READS = 6;

/**
 * One read. Not NfcManager.getTag(): on iOS that hides read errors and returns a tag
 * without a message, so an egg that moved too early looked like a foreign tag.
 */
async function readRecords(): Promise<NdefRecord[] | 'failed' | 'empty'> {
  try {
    const tag = (await NfcManager.ndefHandler.getNdefMessage()) as { ndefMessage?: NdefRecord[] } | undefined;
    return tag?.ndefMessage?.length ? tag.ndefMessage : 'failed';
  } catch (e) {
    return e instanceof NfcError.ZeroLengthMessage ? 'empty' : 'failed';
  }
}

/** iOS: show the system scan sheet and read one egg. A broken read is tried again while the sheet stays open. */
export async function scanEgg(): Promise<ScanResult> {
  await ensureStarted();
  try {
    await NfcManager.requestTechnology(NfcTech.Ndef, { alertMessage: t.tap.scanPrompt });
    let broken = false;
    for (let read = 1; ; read++) {
      const records = await readRecords();
      if (typeof records !== 'string') {
        const payload = eggPayloadFromRecords(records);
        if (!payload) {
          // Shows in the bundler's terminal what the tag holds.
          if (__DEV__) console.log('Not an egg:', JSON.stringify(records));
          return { kind: 'not-an-egg' };
        }
        await NfcManager.setAlertMessageIOS(t.tap.scanSuccess).catch(() => {});
        return { kind: 'egg', payload };
      }
      // "Empty" is tried again too, in case a broken read reports it. Every time: it is empty.
      if (records === 'failed') broken = true;
      if (read === MAX_READS) return { kind: broken ? 'unreadable' : 'not-an-egg' };
      await NfcManager.setAlertMessageIOS(t.tap.scanAgain).catch(() => {});
      // Waits for the tag again. Rejects when the user closes the sheet or iOS ends the scan.
      await NfcManager.restartTechnologyRequestIOS();
    }
  } catch {
    return { kind: 'cancelled' };
  } finally {
    await NfcManager.cancelTechnologyRequest().catch(() => {});
  }
}

export function eggMessageBytes(payload: string): number[] {
  return Ndef.encodeMessage([
    Ndef.record(Ndef.TNF_MIME_MEDIA, EGG_MIME_TYPE, [], payload),
    Ndef.androidApplicationRecord(ANDROID_PACKAGE),
  ]);
}

/**
 * Test panel: write an egg to a sticker, then read it back and compare. Returns only when the
 * sticker holds exactly this egg. Throws with a readable message.
 */
export async function writeEgg(payload: string): Promise<number> {
  const size = ndefMessageSize(payload, ANDROID_PACKAGE);
  if (size > NTAG213_BYTES) throw new Error(t.dev.tooBig(size));
  const ios = Platform.OS === 'ios';
  try {
    await ensureStarted();
    await NfcManager.requestTechnology(NfcTech.Ndef, { alertMessage: t.dev.writePrompt });
    for (let attempt = 1; attempt <= (ios ? MAX_READS : 1); attempt++) {
      if (attempt > 1) await NfcManager.restartTechnologyRequestIOS();
      try {
        await NfcManager.ndefHandler.writeNdefMessage(eggMessageBytes(payload));
      } catch {
        continue;
      }
      // Connect again first, so this reads what the sticker kept, as a later scan will.
      if (ios) await NfcManager.restartTechnologyRequestIOS();
      const records = await readRecords();
      if (typeof records !== 'string' && eggPayloadFromRecords(records) === payload) return size;
    }
  } catch {
    // The sheet was closed or iOS ended the scan: the sticker wasn't checked.
  } finally {
    await NfcManager.cancelTechnologyRequest().catch(() => {});
  }
  throw new Error(t.dev.writeFailed);
}

/**
 * Reading and writing egg stickers with react-native-nfc-manager.
 *
 * Android: taps are handled by the system (NfcEntryActivity in clutch-native),
 * so this file is only used to write stickers from the developer screen.
 * iOS: the app reads eggs here with Core NFC when the user presses "Scan the egg".
 */
import Constants from 'expo-constants';
import NfcManager, { Ndef, NfcTech, type NdefRecord } from 'react-native-nfc-manager';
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

export type ScanResult = { kind: 'egg'; payload: string } | { kind: 'not-an-egg' } | { kind: 'cancelled' };

/** iOS: show the system scan sheet and read one egg. */
export async function scanEgg(): Promise<ScanResult> {
  await ensureStarted();
  try {
    await NfcManager.requestTechnology(NfcTech.Ndef, { alertMessage: t.tap.scanPrompt });
    const tag = await NfcManager.getTag();
    const payload = eggPayloadFromRecords(tag?.ndefMessage);
    if (payload) await NfcManager.setAlertMessageIOS(t.tap.scanSuccess).catch(() => {});
    return payload ? { kind: 'egg', payload } : { kind: 'not-an-egg' };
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

/** Developer screen: write an egg to a sticker. Throws with a readable message. */
export async function writeEgg(payload: string): Promise<number> {
  const size = ndefMessageSize(payload, ANDROID_PACKAGE);
  if (size > NTAG213_BYTES) throw new Error(t.dev.tooBig(size));
  await ensureStarted();
  try {
    await NfcManager.requestTechnology(NfcTech.Ndef, { alertMessage: t.dev.writePrompt });
    await NfcManager.ndefHandler.writeNdefMessage(eggMessageBytes(payload));
    return size;
  } finally {
    await NfcManager.cancelTechnologyRequest().catch(() => {});
  }
}

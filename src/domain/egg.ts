/**
 * The egg tag. NDEF record 1 is a MIME record of type EGG_MIME_TYPE whose text
 * payload is `version|kind|eggId`, e.g. `1|ember|K7Q2M9XD`.
 * Record 2 is an Android Application Record with the package name.
 */
export const EGG_MIME_TYPE = 'application/vnd.clutch.egg';
export const EGG_FORMAT_VERSION = 1;
export const EGG_ID_LENGTH = 8;
/** Crockford base32: no I, L, O, U, so ids are easy to read aloud. */
export const EGG_ID_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
/** NTAG213 user memory. */
export const NTAG213_BYTES = 144;

export type EggPayload = { version: number; kind: string; eggId: string };

export type ParseResult =
  | { ok: true; egg: EggPayload }
  | { ok: false; reason: 'malformed' | 'unsupported-version' | 'unknown-kind' };

const ID_PATTERN = new RegExp(`^[${EGG_ID_ALPHABET}]{${EGG_ID_LENGTH}}$`);

/**
 * Parse a tag payload. Unknown versions and kinds are refused politely,
 * so later tag formats can be added beside version 1.
 */
export function parseEggPayload(raw: string, knownKinds: readonly string[]): ParseResult {
  const parts = raw.trim().split('|');
  if (parts.length < 3) return { ok: false, reason: 'malformed' };
  const [versionText, kind, eggId] = parts;
  const version = Number(versionText);
  if (!Number.isInteger(version) || version < 1) return { ok: false, reason: 'malformed' };
  if (version !== EGG_FORMAT_VERSION) return { ok: false, reason: 'unsupported-version' };
  if (parts.length !== 3 || !ID_PATTERN.test(eggId)) return { ok: false, reason: 'malformed' };
  if (!knownKinds.includes(kind)) return { ok: false, reason: 'unknown-kind' };
  return { ok: true, egg: { version, kind, eggId } };
}

export function encodeEggPayload(kind: string, eggId: string): string {
  return `${EGG_FORMAT_VERSION}|${kind}|${eggId}`;
}

/** New random egg id. `randomBytes` must return at least EGG_ID_LENGTH bytes. */
export function newEggId(randomBytes: Uint8Array): string {
  let id = '';
  for (let i = 0; i < EGG_ID_LENGTH; i++) id += EGG_ID_ALPHABET[randomBytes[i] % 32];
  return id;
}

/**
 * Byte size of the NDEF message written to a sticker, wrapped in its TLV:
 * a short MIME record with the payload, plus an Android Application Record.
 */
export function ndefMessageSize(payload: string, packageName: string): number {
  const shortRecord = (type: number, body: number) => 3 + type + body; // header, type len, payload len
  const mime = shortRecord(utf8Length(EGG_MIME_TYPE), utf8Length(payload));
  const aar = shortRecord('android.com:pkg'.length, utf8Length(packageName));
  const message = mime + aar;
  const tlv = message < 255 ? 2 : 4;
  return message + tlv + 1; // + terminator TLV
}

function utf8Length(s: string): number {
  let n = 0;
  for (const ch of s) {
    const c = ch.codePointAt(0)!;
    n += c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4;
  }
  return n;
}

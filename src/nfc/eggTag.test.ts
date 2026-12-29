import NfcManager, { NfcError } from 'react-native-nfc-manager';
import { EGG_MIME_TYPE } from '@/domain/egg';
import { MAX_READS, scanEgg } from './eggTag';

jest.mock('expo-constants', () => ({ __esModule: true, default: {} }));
jest.mock('react-native-nfc-manager', () => {
  class ZeroLengthMessage extends Error {}
  return {
    __esModule: true,
    default: {
      start: jest.fn(async () => {}),
      requestTechnology: jest.fn(async () => 'Ndef'),
      restartTechnologyRequestIOS: jest.fn(async () => 'Ndef'),
      cancelTechnologyRequest: jest.fn(async () => {}),
      setAlertMessageIOS: jest.fn(async () => {}),
      ndefHandler: { getNdefMessage: jest.fn() },
    },
    Ndef: { TNF_MIME_MEDIA: 2 },
    NfcTech: { Ndef: 'Ndef' },
    NfcError: { ZeroLengthMessage },
  };
});

const nfc = NfcManager as unknown as {
  requestTechnology: jest.Mock;
  restartTechnologyRequestIOS: jest.Mock;
  cancelTechnologyRequest: jest.Mock;
  ndefHandler: { getNdefMessage: jest.Mock };
};
const read = nfc.ndefHandler.getNdefMessage;

const bytes = (s: string) => [...s].map((c) => c.charCodeAt(0));
const message = (type: string, payload: string) => ({ ndefMessage: [{ tnf: 2, type: bytes(type), payload: bytes(payload) }] });
const EGG = '1|ember|K7Q2M9XD';
const egg = message(EGG_MIME_TYPE, EGG);
const lost = () => new Error('NFCError:100');

beforeEach(() => {
  jest.clearAllMocks();
  read.mockReset();
  nfc.restartTechnologyRequestIOS.mockReset().mockResolvedValue('Ndef');
});
// Whatever happens, the scan sheet closes.
afterEach(() => expect(nfc.cancelTechnologyRequest).toHaveBeenCalledTimes(1));

test('reads an egg the first time', async () => {
  read.mockResolvedValue(egg);
  expect(await scanEgg()).toEqual({ kind: 'egg', payload: EGG });
  expect(nfc.restartTechnologyRequestIOS).not.toHaveBeenCalled();
});

test('a broken connection is read again, not called a foreign tag', async () => {
  read.mockRejectedValueOnce(lost()).mockResolvedValueOnce({ ndefMessage: [] }).mockResolvedValue(egg);
  expect(await scanEgg()).toEqual({ kind: 'egg', payload: EGG });
  expect(nfc.restartTechnologyRequestIOS).toHaveBeenCalledTimes(2);
});

test('gives up after a few broken reads and says so', async () => {
  read.mockRejectedValue(lost());
  expect(await scanEgg()).toEqual({ kind: 'unreadable' });
  expect(read).toHaveBeenCalledTimes(MAX_READS);
});

test('a foreign or empty tag is not an egg, without trying again', async () => {
  read.mockResolvedValueOnce(message('text/plain', 'hello'));
  expect(await scanEgg()).toEqual({ kind: 'not-an-egg' });
  nfc.cancelTechnologyRequest.mockClear();
  read.mockRejectedValueOnce(new NfcError.ZeroLengthMessage());
  expect(await scanEgg()).toEqual({ kind: 'not-an-egg' });
  expect(nfc.restartTechnologyRequestIOS).not.toHaveBeenCalled();
});

test('closing the sheet during a retry is a cancel', async () => {
  read.mockRejectedValue(lost());
  nfc.restartTechnologyRequestIOS.mockRejectedValue(new Error('NFCError:200'));
  expect(await scanEgg()).toEqual({ kind: 'cancelled' });
});

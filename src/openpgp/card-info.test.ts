import { describe, expect, test as it } from 'bun:test';
import type { Transmit } from '../types/apdu.types.ts';
import { readCardInfo } from './card-info.ts';

function hex(value: string): Buffer {
  return Buffer.from(value.replaceAll(' ', ''), 'hex');
}

const aid = '00 CA 00 4F 00';
const version = '00 F1 00 00 00';
const uif = '00 CA 00 D6 00';
const pwStatus = '00 CA 00 C4 00';
const kdfDo = '00 CA 00 F9 00';

/** Responses of a YubiKey 5.7.2 with touch fixed, PIN once only and KDF on. */
const yubiKey: ReadonlyMap<string, string> = new Map([
  [aid, 'D2 76 00 01 24 01 03 04 00 06 1A 2B 3C 4D 00 00 90 00'],
  [version, '05 07 02 90 00'],
  [uif, '02 20 90 00'],
  [pwStatus, '00 7F 7F 7F 03 00 03 90 00'],
  [kdfDo, '81 01 03 82 01 08 83 04 00 78 00 00 84 08 01 02 03 04 05 06 07 08 90 00'],
]);

/**
 * Builds a fake card that answers each APDU (as upper-case spaced hex) from a table.
 *
 * @param overrides - Responses replacing those of `yubiKey`.
 * @returns The transmit function and the APDUs sent.
 */
function fakeCard(overrides: readonly (readonly [string, string])[] = []): { transmit: Transmit; sent: string[] } {
  const responses = new Map([...yubiKey, ...overrides]);
  const sent: string[] = [];
  const transmit: Transmit = (apdu) => {
    const key = Array.from(apdu, (byte) => byte.toString(16).padStart(2, '0').toUpperCase()).join(' ');
    sent.push(key);
    const response = responses.get(key);
    return response === undefined
      ? Promise.reject(new Error(`unexpected APDU ${key}`))
      : Promise.resolve(hex(response));
  };
  return { transmit, sent };
}

describe('readCardInfo', () => {
  it('reads serial, firmware, touch policy, PW status and KDF', async () => {
    const { transmit, sent } = fakeCard();
    expect(await readCardInfo(transmit)).toEqual({
      serial: '1A2B3C4D',
      firmwareVersion: { major: 5, minor: 7, patch: 2 },
      signatureTouchPolicy: 'fixed',
      pinValidForMultipleSignatures: false,
      kdf: {
        kind: 'iterated-salted-s2k',
        hashAlgorithm: 'sha256',
        iterationCount: 0x78_00_00,
        pw1Salt: hex('0102030405060708'),
      },
    });
    expect(sent).toEqual([aid, version, uif, pwStatus, kdfDo]);
  });

  it('throws "not a YubiKey" when GET VERSION is rejected', async () => {
    const { transmit } = fakeCard([[version, '6D 00']]);
    await expect(readCardInfo(transmit)).rejects.toThrow('not a YubiKey');
  });

  it('propagates transport failures during GET VERSION', async () => {
    const { transmit } = fakeCard([[version, '']]);
    await expect(readCardInfo(transmit)).rejects.toThrow('Invalid card response');
  });

  it('uses touch policy unknown when the UIF read is rejected', async () => {
    const { transmit } = fakeCard([[uif, '6A 88']]);
    expect((await readCardInfo(transmit)).signatureTouchPolicy).toBe('unknown');
  });

  it('treats a rejected KDF-DO read as KDF none', async () => {
    const { transmit } = fakeCard([[kdfDo, '6A 88']]);
    expect((await readCardInfo(transmit)).kdf).toEqual({ kind: 'none' });
  });

  it('propagates transport failures of optional reads', async () => {
    const { transmit } = fakeCard([[kdfDo, '90']]);
    await expect(readCardInfo(transmit)).rejects.toThrow('Invalid card response');
  });

  it('reports a PIN valid for multiple signatures', async () => {
    const { transmit } = fakeCard([[pwStatus, '01 7F 7F 7F 03 00 03 90 00']]);
    expect((await readCardInfo(transmit)).pinValidForMultipleSignatures).toBe(true);
  });

  it('rejects a card whose AID is not OpenPGP', async () => {
    const { transmit } = fakeCard([[aid, 'A0 00 00 05 27 47 11 17 90 00']]);
    await expect(readCardInfo(transmit)).rejects.toThrow('Invalid AID');
  });

  it('throws when the PW status cannot be read', async () => {
    const { transmit } = fakeCard([[pwStatus, '69 82']]);
    await expect(readCardInfo(transmit)).rejects.toThrow('SW=6982');
  });
});

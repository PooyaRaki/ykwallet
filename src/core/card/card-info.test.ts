import { asError } from '#src/testing/as-error.ts';
import { hexBytes } from '#src/testing/hex-bytes.ts';
import { expect, describe, test as it } from 'vitest';
import { answering } from '#src/testing/fake-transmits.ts';
import type { Transmit } from '#src/core/apdu/apdu.types.ts';
import { resultOrError } from '#src/testing/result-or-error.ts';
import { fakeBytes, fakeSerial, fakeVersion } from '#src/testing/faker.ts';
import { readCardInfo, readFirmwareVersion } from '#src/core/card/card-info.ts';

const aid = '00 CA 00 4F 00';
const version = '00 F1 00 00 00';
const uif = '00 CA 00 D6 00';
const authUif = '00 CA 00 D8 00';
const pwStatus = '00 CA 00 C4 00';
const kdfDo = '00 CA 00 F9 00';
const serial = fakeSerial();
const salt = fakeBytes(8);

/** Responses of a YubiKey 5.7.2 with touch fixed, PIN once only and KDF on. */
const yubiKey: ReadonlyMap<string, string> = new Map([
  [aid, `D2 76 00 01 24 01 03 04 00 06 ${serial} 00 00 90 00`],
  [version, '05 07 02 90 00'],
  [uif, '02 20 90 00'],
  [authUif, '01 20 90 00'],
  [pwStatus, '00 7F 7F 7F 03 00 03 90 00'],
  [kdfDo, `81 01 03 82 01 08 83 04 00 78 00 00 84 08 ${salt.toString('hex')} 90 00`],
]);

/**
 * Builds a fake card that answers each APDU (as upper-case spaced hex) from a table.
 *
 * @param {readonly (readonly [string, string])[]} [overrides] - APDU → response pairs replacing the defaults.
 *
 * @returns {{ transmit: Transmit; sent: string[] }} The transmit function and the APDUs it received.
 */
function fakeCard(overrides: readonly (readonly [string, string])[] = []): { transmit: Transmit; sent: string[] } {
  const responses = new Map([...yubiKey, ...overrides]);
  const sent: string[] = [];
  /**
   * Records the APDU and answers it from the table.
   *
   * @param {Buffer} apdu - The command APDU.
   *
   * @returns {Promise<Buffer>} The table's response; rejects for an APDU not in the table.
   */
  const transmit: Transmit = (apdu: Buffer): Promise<Buffer> => {
    const key = Array.from(apdu, (byte) => byte.toString(16).padStart(2, '0').toUpperCase()).join(' ');
    sent.push(key);
    const response = responses.get(key);
    return response === undefined
      ? Promise.reject(new Error(`unexpected APDU ${key}`))
      : Promise.resolve(hexBytes(response));
  };
  return { transmit, sent };
}

describe('readCardInfo', () => {
  it('reads serial, firmware, touch policy, PW status and KDF', async () => {
    const { transmit, sent } = fakeCard();
    expect(await readCardInfo(transmit)).toStrictEqual({
      serial,
      firmwareVersion: { major: 5, minor: 7, patch: 2 },
      signatureTouchPolicy: 'fixed',
      authenticationTouchPolicy: 'on',
      pinValidForMultipleSignatures: false,
      pinTriesLeft: 3,
      adminPinTriesLeft: 3,
      resettingCodeTriesLeft: 0,
      kdf: {
        kind: 'iterated-salted-s2k',
        hashAlgorithm: 'sha256',
        iterationCount: 0x78_00_00,
        pw1Salt: salt,
        pw3Salt: undefined,
      },
    });
    expect(sent).toStrictEqual([aid, version, uif, authUif, pwStatus, kdfDo]);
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

  it('uses authentication touch policy unknown when its UIF read is rejected', async () => {
    const { transmit } = fakeCard([[authUif, '6A 88']]);
    expect((await readCardInfo(transmit)).authenticationTouchPolicy).toBe('unknown');
  });
});

describe('readCardInfo KDF-DO handling', () => {
  it.each(['6F 00', '69 82', '6A 88', '6D 00'])(
    'fails closed when F9 is rejected with %s on firmware 5.7.2',
    async (sw) => {
      const { transmit } = fakeCard([[kdfDo, sw]]);
      await expect(readCardInfo(transmit)).rejects.toThrow(
        'Card did not report its KDF settings; refusing to send the PIN',
      );
    },
  );

  it('fails closed when F9 is absent (6A88) on firmware 5.4.3', async () => {
    const { transmit } = fakeCard([
      [version, '05 04 03 90 00'],
      [kdfDo, '6A 88'],
    ]);
    await expect(readCardInfo(transmit)).rejects.toThrow('refusing to send the PIN');
  });

  it('fails closed on F9 absent at exactly firmware 5.2.0', async () => {
    const { transmit } = fakeCard([
      [version, '05 02 00 90 00'],
      [kdfDo, '6A 88'],
    ]);
    await expect(readCardInfo(transmit)).rejects.toThrow('refusing to send the PIN');
  });

  it.each(['6A 88', '6A 82', '6B 00', '6D 00'])('treats F9 → %s on firmware 5.1.2 as KDF none', async (sw) => {
    const { transmit } = fakeCard([
      [version, '05 01 02 90 00'],
      [kdfDo, sw],
    ]);
    expect((await readCardInfo(transmit)).kdf).toStrictEqual({ kind: 'none' });
  });

  it.each([
    ['6F 00', 'SW=6F00'],
    ['69 82', 'SW=6982'],
  ])('rethrows F9 → %s on firmware 5.1.2 as a clear error', async (sw, named) => {
    const { transmit } = fakeCard([
      [version, '05 01 02 90 00'],
      [kdfDo, sw],
    ]);
    const error = await resultOrError(readCardInfo(transmit));
    expect(asError(error).message).toContain('Reading the KDF settings failed');
    expect(asError(error).message).toContain(named);
  });
});

describe('readCardInfo errors and flags', () => {
  it.each([uif, authUif, kdfDo])('propagates transport failures of %s', async (apdu) => {
    const { transmit } = fakeCard([[apdu, '90']]);
    await expect(readCardInfo(transmit)).rejects.toThrow('Invalid card response');
  });

  it('reports a PIN valid for multiple signatures', async () => {
    const { transmit } = fakeCard([[pwStatus, '01 7F 7F 7F 03 00 03 90 00']]);
    expect((await readCardInfo(transmit)).pinValidForMultipleSignatures).toBe(true);
  });

  it('reports the PW1 retry counter', async () => {
    const { transmit } = fakeCard([[pwStatus, '00 7F 7F 7F 01 00 03 90 00']]);
    expect((await readCardInfo(transmit)).pinTriesLeft).toBe(1);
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

describe('readFirmwareVersion', () => {
  it('reads major.minor.patch', async () => {
    const firmware = fakeVersion();
    const bytes = Buffer.from([firmware.major, firmware.minor, firmware.patch]).toString('hex');
    expect(await readFirmwareVersion(answering(`${bytes} 90 00`).transmit)).toStrictEqual(firmware);
  });

  it('rejects anything but 3 bytes', async () => {
    await expect(readFirmwareVersion(answering('05 07 90 00').transmit)).rejects.toThrow('Invalid firmware version');
    await expect(readFirmwareVersion(answering('05 07 02 00 90 00').transmit)).rejects.toThrow(
      'Invalid firmware version',
    );
  });
});

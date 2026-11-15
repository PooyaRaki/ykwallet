import type { CardInfo } from '#src/types/yubikey.types.ts';
import { fakeBytes, fakeFirmwareVersion, fakeSerial } from '#src/testing/faker.ts';

/**
 * Card facts for a card that is not set up: no KDF, touch off, PIN valid for many signatures, tries left 3.
 *
 * @param {Partial<CardInfo>} [overrides] - Fields to replace.
 *
 * @returns {CardInfo} A card info.
 */
export function fakeCardInfo(overrides: Partial<CardInfo> = {}): CardInfo {
  return {
    serial: fakeSerial(),
    firmwareVersion: fakeFirmwareVersion(),
    signatureTouchPolicy: 'off',
    kdf: { kind: 'none' },
    pinValidForMultipleSignatures: true,
    pinTriesLeft: 3,
    adminPinTriesLeft: 3,
    ...overrides,
  };
}

/**
 * KDF parameters of a card whose KDF is on.
 *
 * @returns {CardInfo['kdf']} Iterated-salted S2K with random salts.
 */
export function fakeKdfOn(): CardInfo['kdf'] {
  return {
    kind: 'iterated-salted-s2k',
    hashAlgorithm: 'sha256',
    iterationCount: 0x78_00_00,
    pw1Salt: fakeBytes(8),
    pw3Salt: fakeBytes(8),
  };
}

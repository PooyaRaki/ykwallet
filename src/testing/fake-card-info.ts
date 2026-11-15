import { faker } from '@faker-js/faker';
import type { CardInfo } from '#src/device/yubikey.types.ts';
import { fakeBytes, fakeSerial, fakeFirmwareVersion } from '#src/testing/faker.ts';

/**
 * Card facts for a card that is not set up: no KDF, touch not on, PIN valid for many signatures, and 2 or 3 tries left.
 *
 * @param {Partial<CardInfo>} [overrides] - Fields to replace.
 *
 * @returns {CardInfo} A card info.
 */
export function fakeCardInfo(overrides: Partial<CardInfo> = {}): CardInfo {
  return {
    serial: fakeSerial(),
    firmwareVersion: fakeFirmwareVersion(),
    signatureTouchPolicy: faker.helpers.arrayElement(['off', 'cached', 'cached-fixed']),
    kdf: { kind: 'none' },
    pinValidForMultipleSignatures: true,
    pinTriesLeft: faker.number.int({ min: 2, max: 3 }),
    adminPinTriesLeft: faker.number.int({ min: 2, max: 3 }),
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
    iterationCount: faker.number.int({ min: 1, max: 0x7f_ff_ff }),
    pw1Salt: fakeBytes(8),
    pw3Salt: fakeBytes(8),
  };
}

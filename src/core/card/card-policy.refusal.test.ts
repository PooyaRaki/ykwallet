import { faker } from '@faker-js/faker';
import { expect, describe, test as it } from 'vitest';
import { fakeBytes, fakeSerial } from '#src/testing/faker.ts';
import { policyRefusal } from '#src/core/card/card-policy.ts';
import { CARD_MESSAGES } from '#src/core/card/card.messages.ts';
import type { CardInfo, OldFirmwareRule } from '#src/core/card/card.types.ts';

const compliant: CardInfo = {
  serial: fakeSerial(),
  firmwareVersion: { major: 5, minor: 7, patch: 2 },
  signatureTouchPolicy: 'fixed',
  authenticationTouchPolicy: 'fixed',
  pinValidForMultipleSignatures: false,
  resettingCodeTriesLeft: 0,
  adminPinTriesLeft: 3,
  pinTriesLeft: 3,
  kdf: {
    kind: 'iterated-salted-s2k',
    hashAlgorithm: 'sha256',
    iterationCount: 1024,
    pw1Salt: fakeBytes(8),
    pw3Salt: undefined,
  },
};
const insecure: CardInfo = { ...compliant, signatureTouchPolicy: 'off', pinValidForMultipleSignatures: true };
const oldFirmware: CardInfo = { ...compliant, firmwareVersion: { major: 5, minor: 4, patch: 3 } };
const rules: readonly OldFirmwareRule[] = ['refuse', 'overridable', 'accept'];

const touchOff = 'Signature touch policy is off: every signature must require a touch (set it to on or fixed)';
const pinForMany = 'PIN stays valid for multiple signatures: make it valid for one signature only';
const eucleak = 'Firmware 5.4.3 is vulnerable to EUCLEAK';

describe('policyRefusal', () => {
  it.each(rules)('lets a compliant card through (%s)', (rule) => {
    expect(policyRefusal(compliant, rule)).toBeUndefined();
  });

  it.each(rules)('refuses a card without the KDF, whatever the old-firmware rule (%s)', (rule) => {
    expect(policyRefusal({ ...compliant, kdf: { kind: 'none' } }, rule)).toStartWith(
      'card policy: PIN hashing (KDF) is off',
    );
  });

  it.each(rules)('names every setting violation, separated by "; " (%s)', (rule) => {
    expect(policyRefusal(insecure, rule)).toBe(`card policy: ${touchOff}; ${pinForMany}`);
  });

  it('refuses old firmware, naming the override only when the command takes it', () => {
    expect(policyRefusal(oldFirmware, 'refuse')).toStartWith(`card policy: ${eucleak}`);
    expect(policyRefusal(oldFirmware, 'refuse')).not.toContain('--i-accept-old-firmware');
    expect(policyRefusal(oldFirmware, 'overridable')).toEndWith(' (override with --i-accept-old-firmware)');
    expect(policyRefusal(oldFirmware, 'accept')).toBeUndefined();
  });

  it('refuses old firmware with a setting violation even when old firmware is accepted, without the hint', () => {
    const info: CardInfo = { ...oldFirmware, signatureTouchPolicy: 'off' };
    expect(policyRefusal(info, 'accept')).toBe(`card policy: ${touchOff}`);
    expect(policyRefusal(info, 'overridable')).toStartWith(`card policy: ${eucleak}`);
    expect(policyRefusal(info, 'overridable')).not.toContain('--i-accept-old-firmware');
  });
});

describe('policyRefusal blocked PINs', () => {
  it.each(rules)('refuses a blocked user PIN before any other gap (%s)', (rule) => {
    const info: CardInfo = { ...insecure, pinTriesLeft: 0, adminPinTriesLeft: faker.number.int({ min: 1, max: 3 }) };
    expect(policyRefusal(info, rule)).toBe(
      'The user PIN is blocked; unblock it with the admin PIN: run ykwallet config unblock-pin',
    );
  });

  it.each(rules)('names gpg for a blocked user PIN when PIN hashing is off (%s)', (rule) => {
    const info: CardInfo = { ...insecure, kdf: { kind: 'none' }, pinTriesLeft: 0, adminPinTriesLeft: 3 };
    expect(policyRefusal(info, rule)).toBe(CARD_MESSAGES.pinBlockedKdfOff);
  });

  it.each(rules)('sends the user to setup when both PINs are blocked (%s)', (rule) => {
    expect(policyRefusal({ ...insecure, pinTriesLeft: 0, adminPinTriesLeft: 0 }, rule)).toBe(
      'The user and admin PINs are both blocked; the card can only be wiped: run ykwallet setup, which offers to wipe it',
    );
  });

  it.each(rules)('refuses a blocked admin PIN with a working user PIN (%s)', (rule) => {
    const info: CardInfo = { ...compliant, pinTriesLeft: faker.number.int({ min: 1, max: 3 }), adminPinTriesLeft: 0 };
    expect(policyRefusal(info, rule)).toBe(
      'The admin PIN is blocked, so someone may have tried to guess it; the card can only be wiped: run ykwallet setup, ' +
        'which offers to wipe it',
    );
  });
});

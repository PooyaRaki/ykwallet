import { faker } from '@faker-js/faker';
import { drawBox } from '#src/terminal/layout.ts';
import { expect, describe, test as it } from 'vitest';
import { plainPaint } from '#src/terminal/painter.ts';
import { EMOJI } from '#src/terminal/style.constants.ts';
import { FakeOutput } from '#src/testing/fake-output.ts';
import type { CardInfo } from '#src/device/yubikey.types.ts';
import { fakeBytes, fakeSerial } from '#src/testing/faker.ts';
import { SIGN_MESSAGES } from '#src/features/sign/sign.messages.ts';
import { enforceCardPolicy } from '#src/features/sign/card-policy-gate.ts';

const compliant: CardInfo = {
  serial: fakeSerial(),
  firmwareVersion: { major: 5, minor: 7, patch: 2 },
  signatureTouchPolicy: 'fixed',
  pinValidForMultipleSignatures: false,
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
const POLICY_REFUSAL = 'The card does not meet the signing policy; refusing to sign';

describe('enforceCardPolicy', () => {
  it('prints nothing for a compliant card with KDF on', () => {
    const stderr = new FakeOutput();
    enforceCardPolicy(compliant, false, stderr);
    expect(stderr.text).toBe('');
  });

  it.each([false, true])('refuses a card without the KDF, even with the override (%s)', (override) => {
    const stderr = new FakeOutput();
    expect(() => enforceCardPolicy({ ...compliant, kdf: { kind: 'none' } }, override, stderr)).toThrow(
      new Error(POLICY_REFUSAL),
    );
    expect(stderr.text).toStartWith(`${EMOJI.error} Policy violation: PIN hashing (KDF) is off`);
  });

  it.each([false, true])('prints the setting violations and refuses, even with the override (%s)', (override) => {
    const stderr = new FakeOutput();
    expect(() => enforceCardPolicy(insecure, override, stderr)).toThrow(new Error(POLICY_REFUSAL));
    expect(stderr.text).toBe(
      `${EMOJI.error} Policy violation: Signature touch policy is off: every signature must require a touch (set it to on or fixed)\n` +
        `${EMOJI.error} Policy violation: PIN stays valid for multiple signatures: make it valid for one signature only\n`,
    );
  });

  it('refuses old firmware without the override, naming the flag', () => {
    const stderr = new FakeOutput();
    expect(() => enforceCardPolicy(oldFirmware, false, stderr)).toThrow(
      `${POLICY_REFUSAL} (override with --i-accept-old-firmware)`,
    );
    expect(stderr.text).toStartWith(`${EMOJI.error} Policy violation: Firmware 5.4.3 is vulnerable to EUCLEAK`);
  });

  it('lets old firmware sign with the override, after a loud warning', () => {
    const stderr = new FakeOutput();
    enforceCardPolicy(oldFirmware, true, stderr);
    expect(stderr.text).toContain(`${EMOJI.error} Policy violation: Firmware 5.4.3`);
    expect(stderr.text).toEndWith(
      drawBox([SIGN_MESSAGES.oldFirmwareWarning], { title: `${EMOJI.alert} WARNING`, role: 'danger' }, plainPaint),
    );
  });

  it('refuses old firmware with a setting violation too, even with the override', () => {
    const stderr = new FakeOutput();
    expect(() => enforceCardPolicy({ ...oldFirmware, signatureTouchPolicy: 'off' }, true, stderr)).toThrow(
      new Error(POLICY_REFUSAL),
    );
  });
});

describe('enforceCardPolicy blocked PINs', () => {
  it.each([false, true])(
    'refuses a blocked user PIN unconditionally (override %s), before anything else',
    (override) => {
      const stderr = new FakeOutput();
      const info: CardInfo = { ...insecure, pinTriesLeft: 0, adminPinTriesLeft: faker.number.int({ min: 1, max: 3 }) };
      expect(() => enforceCardPolicy(info, override, stderr)).toThrow(
        'The user PIN is blocked; unblock it with the admin PIN: gpg --card-edit, then admin, passwd and option 2',
      );
      expect(stderr.text).toBe('');
    },
  );

  it.each([false, true])('sends the user to setup when both PINs are blocked (override %s)', (override) => {
    const stderr = new FakeOutput();
    const info: CardInfo = { ...insecure, pinTriesLeft: 0, adminPinTriesLeft: 0 };
    expect(() => enforceCardPolicy(info, override, stderr)).toThrow(
      'The user and admin PINs are both blocked; the card can only be wiped: run yksafe setup, which offers to wipe it',
    );
    expect(stderr.text).toBe('');
  });

  it.each([false, true])('refuses a blocked admin PIN with a working user PIN (override %s)', (override) => {
    const stderr = new FakeOutput();
    const info: CardInfo = { ...compliant, pinTriesLeft: faker.number.int({ min: 1, max: 3 }), adminPinTriesLeft: 0 };
    expect(() => enforceCardPolicy(info, override, stderr)).toThrow(
      'The admin PIN is blocked, so someone may have tried to guess it; the card can only be wiped: run yksafe setup, ' +
        'which offers to wipe it',
    );
    expect(stderr.text).toBe('');
  });
});

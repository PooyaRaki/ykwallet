import { expect, describe, test as it } from 'bun:test';
import { FakeOutput } from '#src/testing/fake-output.ts';
import type { CardInfo } from '#src/device/yubikey.types.ts';
import { fakeBytes, fakeSerial } from '#src/testing/faker.ts';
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

describe('enforceCardPolicy', () => {
  it('prints nothing for a compliant card with KDF on', () => {
    const stderr = new FakeOutput();
    enforceCardPolicy(compliant, false, stderr);
    expect(stderr.text).toBe('');
  });

  it('prints the recommendations', () => {
    const stderr = new FakeOutput();
    enforceCardPolicy({ ...compliant, kdf: { kind: 'none' } }, false, stderr);
    expect(stderr.text).toStartWith('Recommendation: KDF is off');
    expect(stderr.text).toEndWith('\n');
  });

  it('prints the violations and refuses without the override', () => {
    const stderr = new FakeOutput();
    expect(() => enforceCardPolicy(insecure, false, stderr)).toThrow(
      'The card does not meet the signing policy; refusing to sign (override with --i-accept-insecure-card)',
    );
    expect(stderr.text).toBe(
      'Policy violation: Signature touch policy is off: every signature must require a touch (set it to on or fixed)\n' +
        'Policy violation: PIN stays valid for multiple signatures: make it valid for one signature only\n',
    );
  });

  it('prints the violations and a loud warning with the override, then continues', () => {
    const stderr = new FakeOutput();
    enforceCardPolicy(insecure, true, stderr);
    expect(stderr.text).toContain('Policy violation: Signature touch policy is off');
    expect(stderr.text).toEndWith(
      '!!! WARNING: --i-accept-insecure-card given: signing with a card that violates the signing policy !!!\n',
    );
  });

  it.each([false, true])('refuses a blocked PIN unconditionally (override %p), before anything else', (override) => {
    const stderr = new FakeOutput();
    expect(() => enforceCardPolicy({ ...insecure, pinTriesLeft: 0 }, override, stderr)).toThrow(
      'The user PIN is blocked; unblock it with the reset code or admin PIN (outside this tool)',
    );
    expect(stderr.text).toBe('');
  });
});

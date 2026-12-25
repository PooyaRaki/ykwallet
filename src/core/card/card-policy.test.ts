import { expect, describe, test as it } from 'vitest';
import type { CardInfo } from '#src/core/card/card.types.ts';
import { fakeBytes, fakeSerial } from '#src/testing/faker.ts';
import { CARD_MESSAGES } from '#src/core/card/card.messages.ts';
import {
  firmwareViolation,
  settingViolations,
  evaluateCardPolicy,
  bitcoinPolicyRefusal,
} from '#src/core/card/card-policy.ts';

const secure: CardInfo = {
  serial: fakeSerial(),
  firmwareVersion: { major: 5, minor: 7, patch: 0 },
  signatureTouchPolicy: 'fixed',
  authenticationTouchPolicy: 'fixed',
  pinValidForMultipleSignatures: false,
  resettingCodeTriesLeft: 0,
  adminPinTriesLeft: 3,
  pinTriesLeft: 3,
  kdf: {
    kind: 'iterated-salted-s2k',
    hashAlgorithm: 'sha256',
    iterationCount: 65_536,
    pw1Salt: fakeBytes(8),
    pw3Salt: undefined,
  },
};

describe('evaluateCardPolicy', () => {
  it('returns no violations for a secure card', () => {
    expect(evaluateCardPolicy(secure)).toStrictEqual([]);
  });

  it.each([
    [5, 7, 0],
    [5, 7, 4],
    [5, 8, 0],
    [6, 0, 0],
  ])('accepts firmware %d.%d.%d', (major, minor, patch) => {
    expect(evaluateCardPolicy({ ...secure, firmwareVersion: { major, minor, patch } })).toStrictEqual([]);
  });

  it.each([
    [5, 6, 9],
    [5, 4, 3],
    [4, 9, 9],
  ])('flags EUCLEAK on firmware %d.%d.%d', (major, minor, patch) => {
    const violations = evaluateCardPolicy({ ...secure, firmwareVersion: { major, minor, patch } });
    expect(violations).toHaveLength(1);
    expect(violations[0]).toContain(`${major}.${minor}.${patch}`);
    expect(violations[0]).toContain('vulnerable to EUCLEAK (YSA-2024-03)');
  });

  it('accepts touch policy on', () => {
    expect(evaluateCardPolicy({ ...secure, signatureTouchPolicy: 'on' })).toStrictEqual([]);
  });

  it.each(['off', 'cached', 'cached-fixed', 'unknown'] as const)('flags touch policy %s', (policy) => {
    const violations = evaluateCardPolicy({ ...secure, signatureTouchPolicy: policy });
    expect(violations).toHaveLength(1);
    expect(violations[0]).toContain(`touch policy is ${policy}`);
  });

  it('flags a PIN valid for multiple signatures', () => {
    const violations = evaluateCardPolicy({ ...secure, pinValidForMultipleSignatures: true });
    expect(violations).toHaveLength(1);
    expect(violations[0]).toContain('multiple signatures');
  });

  it('flags a card without the KDF', () => {
    const violations = evaluateCardPolicy({ ...secure, kdf: { kind: 'none' } });
    expect(violations).toHaveLength(1);
    expect(violations[0]).toContain('PIN hashing (KDF) is off');
    expect(violations[0]).toContain('kdf-setup');
    expect(violations[0]).not.toContain('ykwallet setup');
  });

  it('reports every violation at once', () => {
    const insecure: CardInfo = {
      ...secure,
      firmwareVersion: { major: 5, minor: 2, patch: 7 },
      signatureTouchPolicy: 'off',
      pinValidForMultipleSignatures: true,
      kdf: { kind: 'none' },
    };
    expect(evaluateCardPolicy(insecure)).toHaveLength(4);
  });
});

describe('firmwareViolation and settingViolations', () => {
  const oldOnly: CardInfo = { ...secure, firmwareVersion: { major: 5, minor: 6, patch: 9 } };

  it('reports old firmware apart from the settings', () => {
    expect(firmwareViolation(oldOnly)).toContain('EUCLEAK');
    expect(settingViolations(oldOnly)).toStrictEqual([]);
  });

  it('reports a setting apart from the firmware', () => {
    const touchOff: CardInfo = { ...secure, signatureTouchPolicy: 'off' };
    expect(firmwareViolation(touchOff)).toBeUndefined();
    expect(settingViolations(touchOff)).toHaveLength(1);
  });
});

describe('bitcoinPolicyRefusal', () => {
  it.each(['on', 'fixed'] as const)('accepts an authentication touch policy of %s', (policy) => {
    expect(bitcoinPolicyRefusal({ ...secure, authenticationTouchPolicy: policy }, 'refuse')).toBeUndefined();
  });

  it.each(['off', 'cached', 'cached-fixed', 'unknown'] as const)(
    'refuses an authentication touch policy of %s',
    (policy) => {
      expect(bitcoinPolicyRefusal({ ...secure, authenticationTouchPolicy: policy }, 'refuse')).toBe(
        CARD_MESSAGES.policyRefused(CARD_MESSAGES.authenticationTouchPolicy(policy)),
      );
    },
  );

  it('joins the authentication touch into the same line as the other gaps', () => {
    const refusal = bitcoinPolicyRefusal(
      { ...secure, authenticationTouchPolicy: 'off', kdf: { kind: 'none' } },
      'refuse',
    );

    expect(refusal).toBe(
      CARD_MESSAGES.policyRefused(`${CARD_MESSAGES.kdfOff}; ${CARD_MESSAGES.authenticationTouchPolicy('off')}`),
    );
  });

  it('still refuses a blocked PIN first', () => {
    expect(bitcoinPolicyRefusal({ ...secure, pinTriesLeft: 0, authenticationTouchPolicy: 'off' }, 'refuse')).toBe(
      CARD_MESSAGES.pinBlocked,
    );
  });
});

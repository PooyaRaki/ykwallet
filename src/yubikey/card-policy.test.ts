import { describe, expect, test as it } from 'bun:test';
import type { CardInfo } from '#src/types/yubikey.types.ts';
import { fakeBytes, fakeSerial } from '#src/testing/faker.ts';
import { describeCardRecommendations, evaluateCardPolicy } from '#src/yubikey/card-policy.ts';

const secure: CardInfo = {
  serial: fakeSerial(),
  firmwareVersion: { major: 5, minor: 7, patch: 0 },
  signatureTouchPolicy: 'fixed',
  pinValidForMultipleSignatures: false,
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
    expect(evaluateCardPolicy(secure)).toEqual([]);
  });

  it.each([
    [5, 7, 0],
    [5, 7, 4],
    [5, 8, 0],
    [6, 0, 0],
  ])('accepts firmware %d.%d.%d', (major, minor, patch) => {
    expect(evaluateCardPolicy({ ...secure, firmwareVersion: { major, minor, patch } })).toEqual([]);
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
    expect(evaluateCardPolicy({ ...secure, signatureTouchPolicy: 'on' })).toEqual([]);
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

  it('reports every violation at once and ignores KDF', () => {
    const insecure: CardInfo = {
      ...secure,
      firmwareVersion: { major: 5, minor: 2, patch: 7 },
      signatureTouchPolicy: 'off',
      pinValidForMultipleSignatures: true,
      kdf: { kind: 'none' },
    };
    expect(evaluateCardPolicy(insecure)).toHaveLength(3);
  });
});

describe('describeCardRecommendations', () => {
  it('recommends enabling KDF when it is off', () => {
    const recommendations = describeCardRecommendations({ ...secure, kdf: { kind: 'none' } });
    expect(recommendations).toHaveLength(1);
    expect(recommendations[0]).toContain('KDF');
  });

  it('has nothing to recommend when KDF is on', () => {
    expect(describeCardRecommendations(secure)).toEqual([]);
  });
});

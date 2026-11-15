import { it, expect, describe } from 'bun:test';
import { secp256k1 } from '@noble/curves/secp256k1';
import { hexBytes } from '#src/testing/hex-bytes.ts';
import { fakeBytes, fakePublicKey, fakeTimestamp } from '#src/testing/faker.ts';
import { computeFingerprint, encodePublicKeyPacket } from '#src/protocol/openpgp/fingerprint.ts';

describe('encodePublicKeyPacket', () => {
  it('wraps the point in the fixed v4 ECDSA secp256k1 fields', () => {
    const point = fakePublicKey();
    const createdAt = fakeTimestamp();
    const time = Buffer.alloc(4);
    time.writeUInt32BE(createdAt);

    const packet = encodePublicKeyPacket(point, createdAt);

    expect(packet).toEqual(Buffer.concat([hexBytes('04'), time, hexBytes('13 05 2B 81 04 00 0A 02 03'), point]));
  });

  it('refuses a point that is not 65 bytes', () => {
    expect(() => encodePublicKeyPacket(fakeBytes(64), fakeTimestamp())).toThrow('Public key must be 65 bytes');
  });

  it.each([-1, 2 ** 32, Number.NaN])('refuses the time %d', (createdAt) => {
    expect(() => encodePublicKeyPacket(fakePublicKey(), createdAt)).toThrow();
  });
});

describe('computeFingerprint', () => {
  it('matches the fingerprint gpg computes (key 07 x 32, created 1700000000; gpg --list-packets keyid 3FCD3002C1C9D304)', () => {
    const publicKey = Buffer.from(secp256k1.getPublicKey(Buffer.alloc(32, 0x07), false));
    expect(computeFingerprint(publicKey, 1_700_000_000).toString('hex')).toBe(
      // biome-ignore lint/security/noSecrets: a fingerprint test vector computed by gpg, not a secret.
      'afeaba1b8bdb6afe1a1fd0ad3fcd3002c1c9d304',
    );
  });

  it('is 20 bytes and stable for the same key and time', () => {
    const point = fakePublicKey();
    const createdAt = fakeTimestamp();

    expect(computeFingerprint(point, createdAt)).toHaveLength(20);
    expect(computeFingerprint(point, createdAt)).toEqual(computeFingerprint(point, createdAt));
  });

  it('changes when the timestamp changes', () => {
    const point = fakePublicKey();
    const createdAt = fakeTimestamp();

    expect(computeFingerprint(point, createdAt)).not.toEqual(
      computeFingerprint(point, createdAt === 1 ? 2 : createdAt - 1),
    );
  });

  it('changes when the key changes', () => {
    const createdAt = fakeTimestamp();

    expect(computeFingerprint(fakePublicKey(), createdAt)).not.toEqual(computeFingerprint(fakePublicKey(), createdAt));
  });
});

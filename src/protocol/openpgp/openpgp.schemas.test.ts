import { hexBytes } from '#src/testing/hex-bytes.ts';
import { expect, describe, test as it } from 'vitest';
import { secp256k1 } from '@noble/curves/secp256k1.js';
import { fakePin, fakeBytes } from '#src/testing/faker.ts';
import { digestSchema, ecPointSchema, pinBytesSchema } from '#src/protocol/openpgp/openpgp.schemas.ts';

/** A valid uncompressed secp256k1 public key (of a random private key). */
const validPoint = Buffer.from(secp256k1.getPublicKey(fakeBytes(32), false));

describe('ecPointSchema', () => {
  it('accepts a point on secp256k1', () => {
    expect(ecPointSchema.safeParse(validPoint).success).toBe(true);
  });

  it('rejects a point that is not on the curve', () => {
    const offCurve = Buffer.from(validPoint);
    offCurve[64] = (offCurve[64] ?? 0) ^ 1;
    expect(ecPointSchema.safeParse(offCurve).success).toBe(false);
  });

  it('rejects an all-zero body', () => {
    expect(ecPointSchema.safeParse(Buffer.concat([hexBytes('04'), Buffer.alloc(64)])).success).toBe(false);
  });

  it('rejects a wrong prefix or length', () => {
    expect(ecPointSchema.safeParse(Buffer.concat([hexBytes('05'), validPoint.subarray(1)])).success).toBe(false);
    expect(ecPointSchema.safeParse(validPoint.subarray(0, 64)).success).toBe(false);
  });
});

describe('pinBytesSchema', () => {
  it.each([6, 127])('accepts %d bytes', (length) => {
    expect(pinBytesSchema.safeParse(fakeBytes(length)).success).toBe(true);
  });

  it('accepts a random valid PIN', () => {
    expect(pinBytesSchema.safeParse(Buffer.from(fakePin(), 'utf8')).success).toBe(true);
  });

  it.each([5, 128])('rejects %d bytes', (length) => {
    expect(pinBytesSchema.safeParse(fakeBytes(length)).success).toBe(false);
  });
});

describe('digestSchema', () => {
  it('requires 32 bytes', () => {
    expect(digestSchema.safeParse(fakeBytes(32)).success).toBe(true);
    expect(digestSchema.safeParse(fakeBytes(31)).success).toBe(false);
  });
});

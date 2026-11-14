import { describe, expect, test as it } from 'bun:test';
import { digestSchema, ecPointSchema, pinBytesSchema, pinSchema } from './openpgp.schemas.ts';

function hex(value: string): Buffer {
  return Buffer.from(value.replaceAll(' ', ''), 'hex');
}

/** A valid uncompressed secp256k1 public key. */
const validPoint = hex(
  '04083294 4c5e7044 6ee84331 5f523239 a426c80f 61c2866d a82d8c62 69eb5374 53b47b31' +
    '0e30eb7d ef3addd6 c8078a5a 292ffe44 e60a8d2b fd6402f4 2886a26c 8e',
);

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
    expect(ecPointSchema.safeParse(Buffer.concat([hex('04'), Buffer.alloc(64)])).success).toBe(false);
  });

  it('rejects a wrong prefix or length', () => {
    expect(ecPointSchema.safeParse(Buffer.concat([hex('05'), validPoint.subarray(1)])).success).toBe(false);
    expect(ecPointSchema.safeParse(validPoint.subarray(0, 64)).success).toBe(false);
  });
});

describe('pinBytesSchema', () => {
  it('accepts 6 to 127 bytes', () => {
    expect(pinBytesSchema.safeParse(Buffer.alloc(6, 0x31)).success).toBe(true);
    expect(pinBytesSchema.safeParse(Buffer.alloc(127, 0x31)).success).toBe(true);
  });

  it('rejects shorter or longer PINs', () => {
    expect(pinBytesSchema.safeParse(Buffer.alloc(5, 0x31)).success).toBe(false);
    expect(pinBytesSchema.safeParse(Buffer.alloc(128, 0x31)).success).toBe(false);
  });
});

describe('pinSchema', () => {
  it('measures the PIN length in UTF-8 bytes', () => {
    expect(pinSchema.safeParse('123456').success).toBe(true);
    expect(pinSchema.safeParse('12345').success).toBe(false);
    expect(pinSchema.safeParse('ééé').success).toBe(true);
  });
});

describe('digestSchema', () => {
  it('requires 32 bytes', () => {
    expect(digestSchema.safeParse(Buffer.alloc(32)).success).toBe(true);
    expect(digestSchema.safeParse(Buffer.alloc(31)).success).toBe(false);
  });
});

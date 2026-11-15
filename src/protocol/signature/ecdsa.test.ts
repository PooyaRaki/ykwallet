import { fakeBytes } from '#src/testing/faker.ts';
import { expect, describe, test as it } from 'bun:test';
import { toLowS, parseRawSignature } from '#src/protocol/signature/ecdsa.ts';
import { SECP256K1_N, SECP256K1_HALF_N } from '#src/protocol/signature/signature.constants.ts';

describe('toLowS', () => {
  it('keeps a low s and flips a high s', () => {
    expect(toLowS(SECP256K1_HALF_N)).toBe(SECP256K1_HALF_N);
    expect(toLowS(SECP256K1_HALF_N + 1n)).toBe(SECP256K1_N - SECP256K1_HALF_N - 1n);
  });
});

describe('parseRawSignature', () => {
  it('splits r and s and normalises s to low-s', () => {
    const r = fakeBytes(32);
    const raw = Buffer.concat([r, Buffer.from((SECP256K1_N - 1n).toString(16), 'hex')]);
    expect(parseRawSignature(raw)).toEqual({ r: r.toString('hex'), s: `${'00'.repeat(31)}01` });
  });

  it.each([0, 63, 65])('rejects a %d-byte signature', (length) => {
    expect(() => parseRawSignature(Buffer.alloc(length))).toThrow(`Unexpected signature length ${length}`);
  });
});

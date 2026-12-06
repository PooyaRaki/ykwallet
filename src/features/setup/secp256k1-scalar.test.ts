import { it, expect, describe } from 'vitest';
import { fakeScalar } from '#src/testing/faker.ts';
import { SECP256K1_N } from '#src/protocol/signature/signature.constants.ts';
import { addModOrder, assertValidPrivateKey } from '#src/features/setup/secp256k1-scalar.ts';

const INVALID_KEY = 'The derived key is not a valid secp256k1 key; run setup again';

/**
 * Writes a number as a 32-byte big-endian buffer.
 *
 * @param {bigint} value - A number in [0, 2^256 - 1].
 *
 * @returns {Buffer} Its 32 bytes.
 */
function bytes32(value: bigint): Buffer {
  return Buffer.from(value.toString(16).padStart(64, '0'), 'hex');
}

/**
 * Reads a 32-byte big-endian buffer as a number.
 *
 * @param {Buffer} value - The bytes.
 *
 * @returns {bigint} The number.
 */
function toBigInt(value: Buffer): bigint {
  return BigInt(`0x${value.toString('hex')}`);
}

describe('assertValidPrivateKey', () => {
  it.each([
    ['1', 1n],
    ['n - 1', SECP256K1_N - 1n],
  ])('accepts the boundary key %s', (_name, key) => {
    expect(() => assertValidPrivateKey(bytes32(key))).not.toThrow();
  });

  it('accepts a random valid key', () => {
    expect(() => assertValidPrivateKey(fakeScalar())).not.toThrow();
  });

  it.each([
    ['0', 0n],
    ['n', SECP256K1_N],
    ['n + 1', SECP256K1_N + 1n],
    ['2^256 - 1', 2n ** 256n - 1n],
  ])('refuses the key %s', (_name, key) => {
    expect(() => assertValidPrivateKey(bytes32(key))).toThrow(INVALID_KEY);
  });

  it('leaves the key untouched', () => {
    const key = fakeScalar();
    const copy = Buffer.from(key);

    assertValidPrivateKey(key);

    expect(key).toEqual(copy);
  });
});

describe('addModOrder', () => {
  it.each([
    ['a sum below n', 1n, 2n, 3n],
    ['a sum of exactly n, to 0', SECP256K1_N - 1n, 1n, 0n],
    ['a sum between n and 2^256', SECP256K1_N - 1n, 2n, 1n],
    ['a sum that carries past 2^256', SECP256K1_N - 1n, SECP256K1_N - 1n, SECP256K1_N - 2n],
  ])('reduces %s', (_name, left, right, expected) => {
    expect(toBigInt(addModOrder(bytes32(left), bytes32(right)))).toBe(expected);
  });

  it('matches bigint arithmetic for random keys', () => {
    const left = fakeScalar();
    const right = fakeScalar();

    expect(toBigInt(addModOrder(left, right))).toBe((toBigInt(left) + toBigInt(right)) % SECP256K1_N);
  });

  it('leaves both inputs untouched and returns a buffer of its own', () => {
    const left = fakeScalar();
    const right = fakeScalar();
    const copies = [Buffer.from(left), Buffer.from(right)];

    const sum = addModOrder(left, right);

    expect([left, right]).toEqual(copies);
    expect(sum).toHaveLength(32);
    expect(sum.buffer.byteLength).toBe(32);
  });
});

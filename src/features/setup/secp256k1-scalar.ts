// secp256k1 private-key arithmetic on 32-byte big-endian buffers instead of bigints: a bigint cannot be zeroed, a
// buffer can. Bytes are read with readUInt8, which throws on a bad offset instead of quietly reading 0.
import { BITS_PER_BYTE } from '#src/shared/encoding/encoding.constants.ts';
import { SECP256K1_SCALAR_MESSAGES } from '#src/features/setup/secp256k1-scalar.messages.ts';
import { BYTE_MASK, SCALAR_BYTES, SECP256K1_ORDER_BYTES } from '#src/features/setup/secp256k1-scalar.constants.ts';

/**
 * Subtracts the secp256k1 order from a 32-byte big-endian number.
 *
 * @param {Buffer} value - The number, left unchanged.
 * @param {Buffer} difference - Receives `value - n` modulo 2^256.
 *
 * @returns {number} The final borrow: 1 when `value` is below the order, else 0.
 */
function subtractOrder(value: Buffer, difference: Buffer): number {
  let borrow = 0;
  for (let index = SCALAR_BYTES - 1; index >= 0; index -= 1) {
    const result = value.readUInt8(index) - SECP256K1_ORDER_BYTES.readUInt8(index) - borrow;
    difference.writeUInt8(result & BYTE_MASK, index);
    borrow = (result >> BITS_PER_BYTE) & 1;
  }
  return borrow;
}

/**
 * Checks a 32-byte big-endian number is a valid private key, in [1, n - 1].
 *
 * @param {Buffer} key - The candidate key, left unchanged.
 *
 * @throws {Error} If it is zero or not below the secp256k1 order (BIP-32 calls such a child invalid).
 */
export function assertValidPrivateKey(key: Buffer): void {
  const scratch = Buffer.alloc(SCALAR_BYTES);
  const belowOrder = subtractOrder(key, scratch) === 1;
  scratch.fill(0);
  if (!belowOrder || key.every((byte) => byte === 0)) {
    throw new Error(SECP256K1_SCALAR_MESSAGES.invalidDerivedKey);
  }
}

/**
 * Adds two private keys modulo the secp256k1 order, byte by byte.
 *
 * @param {Buffer} left - A number below the order, left unchanged.
 * @param {Buffer} right - A number below the order, left unchanged.
 *
 * @returns {Buffer} `(left + right) mod n`, in a buffer of its own; the caller zeroes it.
 */
export function addModOrder(left: Buffer, right: Buffer): Buffer {
  const sum = Buffer.alloc(SCALAR_BYTES);
  let carry = 0;
  for (let index = SCALAR_BYTES - 1; index >= 0; index -= 1) {
    const result = left.readUInt8(index) + right.readUInt8(index) + carry;
    sum.writeUInt8(result & BYTE_MASK, index);
    carry = result >> BITS_PER_BYTE;
  }
  const reduced = Buffer.alloc(SCALAR_BYTES);
  const borrow = subtractOrder(sum, reduced);
  // Both inputs are below n, so the sum is below 2n: one subtraction of n is enough when the sum reaches n.
  const reachesOrder = carry === 1 || borrow === 0;
  (reachesOrder ? sum : reduced).fill(0);
  return reachesOrder ? reduced : sum;
}

import { createECDH } from 'node:crypto';
import { CRYPTO_MESSAGES } from '#src/core/crypto/crypto.messages.ts';
import type { PublicKeyFormat } from '#src/core/crypto/crypto.types.ts';
import { BYTE_MAX, BITS_PER_BYTE } from '#src/shared/encoding/encoding.constants.ts';
import { SCALAR_BYTES, SECP256K1_ORDER_BYTES } from '#src/core/crypto/crypto.constants.ts';

// secp256k1 private-key arithmetic on 32-byte big-endian buffers instead of bigints: a bigint cannot be zeroed, a
// buffer can. Bytes are read with readUInt8, which throws on a bad offset instead of quietly reading 0.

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
    difference.writeUInt8(result & BYTE_MAX, index);
    borrow = (result >> BITS_PER_BYTE) & 1;
  }
  return borrow;
}

/**
 * Adds two 32-byte big-endian numbers byte by byte.
 *
 * @param {Buffer} left - The first number, left unchanged.
 * @param {Buffer} right - The second number, left unchanged.
 * @param {Buffer} sum - Receives the low 32 bytes of the sum; the caller owns and zeroes it.
 *
 * @returns {number} The carry out of the top byte: 0 or 1.
 */
function addScalars(left: Buffer, right: Buffer, sum: Buffer): number {
  let carry = 0;
  for (let index = SCALAR_BYTES - 1; index >= 0; index -= 1) {
    const result = left.readUInt8(index) + right.readUInt8(index) + carry;
    sum.writeUInt8(result & BYTE_MAX, index);
    carry = result >> BITS_PER_BYTE;
  }
  return carry;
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
  const isBelowOrder = subtractOrder(key, scratch) === 1;
  scratch.fill(0);
  if (!isBelowOrder || key.every((byte) => byte === 0)) {
    throw new Error(CRYPTO_MESSAGES.invalidDerivedKey);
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
  const carry = addScalars(left, right, sum);
  const reduced = Buffer.alloc(SCALAR_BYTES);
  const borrow = subtractOrder(sum, reduced);
  // Both inputs are below n, so the sum is below 2n: one subtraction of n is enough when the sum reaches n.
  const doesReachOrder = carry === 1 || borrow === 0;
  (doesReachOrder ? sum : reduced).fill(0);
  return doesReachOrder ? reduced : sum;
}

/**
 * Computes the secp256k1 public key of a private key with Node's OpenSSL, not in JavaScript: OpenSSL keeps the key in
 * native memory and clears it when it frees it, where a JavaScript bigint copy could never be zeroed.
 *
 * @param {Buffer} privateKey - 32-byte private key; the caller keeps and zeroes it.
 * @param {PublicKeyFormat} format - 33-byte compressed or 65-byte uncompressed serialisation.
 *
 * @returns {Buffer} The public key.
 * @throws {Error} If the private key is not in [1, n - 1].
 */
export function publicKeyOf(privateKey: Buffer, format: PublicKeyFormat): Buffer {
  const ecdh = createECDH('secp256k1');
  ecdh.setPrivateKey(privateKey);
  return ecdh.getPublicKey(undefined, format);
}

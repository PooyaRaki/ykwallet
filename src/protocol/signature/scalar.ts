import { bufferToBigInt } from '#src/shared/encoding/hex.ts';
import { SECP256K1_N } from '#src/protocol/signature/signature.constants.ts';

/**
 * Checks that a big-endian scalar is a valid secp256k1 signature component (1 ≤ x < n).
 *
 * @param {Buffer} bytes - The big-endian scalar.
 *
 * @returns {boolean} `true` when the scalar is in [1, n-1].
 */
export function isValidScalar(bytes: Buffer): boolean {
  const value = bufferToBigInt(bytes);
  return value > 0n && value < SECP256K1_N;
}

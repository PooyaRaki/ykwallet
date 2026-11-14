import { z } from 'zod';
import { size, isHex, type Hex } from 'viem';
import { bufferToBigInt } from '../utils/hex.ts';
import { bufferOfLength } from '../utils/buffer.schemas.ts';
import { SECP256K1_N, SCALAR_BYTES, RAW_SIGNATURE_BYTES } from './signature.constants.ts';

/**
 * Checks that a big-endian scalar is a valid secp256k1 signature component (1 ≤ x < n).
 *
 * @param bytes - Scalar bytes.
 * @returns True if the scalar is in range.
 */
function isValidScalar(bytes: Buffer): boolean {
  const value = bufferToBigInt(bytes);
  return value > 0n && value < SECP256K1_N;
}

/** A `0x`-prefixed 32-byte hex string (a safeTxHash). */
export const hash32Schema = z.custom<Hex>(
  (value) => typeof value === 'string' && isHex(value, { strict: true }) && size(value) === SCALAR_BYTES,
  { message: `must be a 0x-prefixed ${SCALAR_BYTES}-byte hex string` },
);

/** The raw r‖s signature returned by the card, with both scalars in [1, n-1]. */
export const rawSignatureSchema = bufferOfLength(RAW_SIGNATURE_BYTES).refine(
  (signature) => isValidScalar(signature.subarray(0, SCALAR_BYTES)) && isValidScalar(signature.subarray(SCALAR_BYTES)),
  { message: 'r and s must be in [1, n-1]' },
);

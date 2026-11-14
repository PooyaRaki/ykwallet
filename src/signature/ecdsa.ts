import { toPaddedHex, bufferToBigInt } from '../utils/hex.ts';
import type { SignatureScalars } from '../types/signature.types.ts';
import { SECP256K1_N, SCALAR_BYTES, SECP256K1_HALF_N, RAW_SIGNATURE_BYTES } from './signature.constants.ts';

/**
 * Normalises a signature scalar to the lower half of the curve order (EIP-2).
 *
 * @param s - The `s` scalar.
 * @returns `s` or `n - s`, whichever is in the lower half.
 */
export function toLowS(s: bigint): bigint {
  return s > SECP256K1_HALF_N ? SECP256K1_N - s : s;
}

/**
 * Splits a raw r‖s signature into hex scalars, normalising `s` to low-s.
 *
 * @param rawSignature - 64-byte signature returned by the card.
 * @returns The `r` and low-s `s` scalars.
 * @throws If the signature is not exactly 64 bytes.
 */
export function parseRawSignature(rawSignature: Buffer): SignatureScalars {
  if (rawSignature.length !== RAW_SIGNATURE_BYTES) {
    throw new Error(`Unexpected signature length ${rawSignature.length}`);
  }
  const r = rawSignature.subarray(0, SCALAR_BYTES).toString('hex');
  const s = toLowS(bufferToBigInt(rawSignature.subarray(SCALAR_BYTES)));
  return { r, s: toPaddedHex(s, SCALAR_BYTES) };
}

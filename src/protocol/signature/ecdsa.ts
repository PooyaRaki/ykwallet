import { toPaddedHex, bufferToBigInt } from '#src/shared/encoding/hex.ts';
import type { SignatureScalars } from '#src/protocol/signature/signature.types.ts';
import { SIGNATURE_MESSAGES } from '#src/protocol/signature/signature.messages.ts';
import {
  SECP256K1_N,
  SCALAR_BYTES,
  SECP256K1_HALF_N,
  RAW_SIGNATURE_BYTES,
} from '#src/protocol/signature/signature.constants.ts';

/**
 * Normalises a signature scalar to the lower half of the curve order (EIP-2).
 *
 * @param {bigint} s - The `s` scalar of a signature.
 *
 * @returns {bigint} `s` or `n - s`, whichever is in the lower half.
 */
export function toLowS(s: bigint): bigint {
  return s > SECP256K1_HALF_N ? SECP256K1_N - s : s;
}

/**
 * Splits a raw r‖s signature into hex scalars, normalising `s` to low-s.
 *
 * @param {Buffer} rawSignature - The 64-byte `r ‖ s` signature from the card.
 *
 * @returns {SignatureScalars} `r` and low-s `s` as 64 hex digits each, without `0x`.
 * @throws {Error} If the signature is not exactly 64 bytes.
 */
export function parseRawSignature(rawSignature: Buffer): SignatureScalars {
  if (rawSignature.length !== RAW_SIGNATURE_BYTES) {
    throw new Error(SIGNATURE_MESSAGES.signatureLength(rawSignature.length));
  }
  const r = rawSignature.subarray(0, SCALAR_BYTES).toString('hex');
  const s = toLowS(bufferToBigInt(rawSignature.subarray(SCALAR_BYTES)));
  return { r, s: toPaddedHex(s, SCALAR_BYTES) };
}

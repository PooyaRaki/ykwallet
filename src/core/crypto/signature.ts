import { type Hex, isAddressEqual, recoverAddress } from 'viem';
import { CRYPTO_MESSAGES } from '#src/core/crypto/crypto.messages.ts';
import type { SignatureScalars } from '#src/core/crypto/crypto.types.ts';
import { hexToBuffer, toPaddedHex, bufferToBigInt } from '#src/shared/encoding/hex.ts';
import {
  SECP256K1_N,
  RECOVERY_IDS,
  SCALAR_BYTES,
  SECP256K1_HALF_N,
  RAW_SIGNATURE_BYTES,
} from '#src/core/crypto/crypto.constants.ts';

/**
 * Builds the 65-byte r‖s‖v signatures for every possible recovery id.
 *
 * @param {SignatureScalars} scalars - `r` and `s` as hex digits.
 *
 * @returns {Hex[]} One candidate signature per recovery id.
 */
function buildCandidates(scalars: SignatureScalars): Hex[] {
  return RECOVERY_IDS.map((recoveryId): Hex => `0x${scalars.r}${scalars.s}${recoveryId}`);
}

/**
 * Checks whether a signature over `hash` recovers to `signer`.
 *
 * @param {Hex} hash - The signed 32-byte hash.
 * @param {Hex} signature - A 65-byte candidate signature.
 * @param {Hex} signer - The expected address.
 *
 * @returns {Promise<boolean>} `true` when the recovered address equals `signer`.
 */
async function doesRecoverTo(hash: Hex, signature: Hex, signer: Hex): Promise<boolean> {
  return isAddressEqual(await recoverAddress({ hash, signature }), signer);
}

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
    throw new Error(CRYPTO_MESSAGES.signatureLength(rawSignature.length));
  }
  const r = rawSignature.subarray(0, SCALAR_BYTES).toString('hex');
  const s = toLowS(bufferToBigInt(rawSignature.subarray(SCALAR_BYTES)));
  return { r, s: toPaddedHex(s, SCALAR_BYTES) };
}

/**
 * Picks the recovery id that makes the signature recover to `signer`.
 *
 * @param {Hex} hash - The signed 32-byte hash.
 * @param {SignatureScalars} scalars - `r` and low-s `s` from the card.
 * @param {Hex} signer - The address the signature must recover to.
 *
 * @returns {Promise<Hex>} The 65-byte Ethereum signature (r‖s‖v, v = 27/28).
 * @throws {Error} If no recovery id yields `signer`.
 */
export async function toRecoverableSignature(hash: Hex, scalars: SignatureScalars, signer: Hex): Promise<Hex> {
  const candidates = buildCandidates(scalars);
  const matches = await Promise.all(candidates.map((candidate) => doesRecoverTo(hash, candidate, signer)));
  const signature = candidates.find((_candidate, index) => matches[index] === true);
  if (signature === undefined) {
    throw new Error(CRYPTO_MESSAGES.wrongSigner);
  }
  return signature;
}

/**
 * Finds the signature that `signer` made over `hash` among signatures of unknown origin. Anyone can turn a signature
 * into its high-s form, which recovers to the same address, so the low-s form is returned: the one the card gave.
 *
 * @param {Hex} hash - The 32-byte hash.
 * @param {readonly Hex[]} signatures - 65-byte signatures (r‖s‖v, v = 27/28), not trusted.
 * @param {Hex} signer - The address the signature must recover to.
 *
 * @returns {Promise<Hex | undefined>} The first one that recovers to `signer`, low-s; `undefined` when none does.
 */
export async function findSignatureBy(hash: Hex, signatures: readonly Hex[], signer: Hex): Promise<Hex | undefined> {
  for (const signature of signatures) {
    try {
      const rawSignature = hexToBuffer(signature).subarray(0, RAW_SIGNATURE_BYTES);
      return await toRecoverableSignature(hash, parseRawSignature(rawSignature), signer);
    } catch {
      // Another signer's, or nobody's: the next one may still be the signer's.
    }
  }
  return undefined;
}

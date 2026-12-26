import { secp256k1 } from '@noble/curves/secp256k1.js';
import { CRYPTO_MESSAGES } from '#src/core/crypto/crypto.messages.ts';

/**
 * Compresses a secp256k1 public key, checking that it is a point of the curve.
 *
 * @param {Buffer} publicKey - 33 (compressed) or 65 (uncompressed) bytes.
 *
 * @returns {Uint8Array} The 33-byte compressed point.
 * @throws {Error} If the bytes are not a point of secp256k1.
 */
export function compressPublicKey(publicKey: Buffer): Uint8Array {
  try {
    return secp256k1.Point.fromBytes(publicKey).toBytes(true);
  } catch (error) {
    throw new Error(CRYPTO_MESSAGES.notOnCurve, { cause: error });
  }
}

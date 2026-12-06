import { createECDH } from 'node:crypto';
import type { PublicKeyFormat } from '#src/features/setup/setup.types.ts';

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
  return ecdh.getPublicKey(null, format);
}

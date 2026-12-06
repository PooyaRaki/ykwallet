import type { SealedSecret } from '#src/shared/secrets/sealed-secret.ts';
import { OPENPGP_MESSAGES } from '#src/protocol/openpgp/openpgp.messages.ts';
import { KEY_IMPORT_HEADER, SECP256K1_KEY_BYTES } from '#src/protocol/openpgp/openpgp.constants.ts';

/**
 * Builds the PUT DATA payload that imports a secp256k1 private key into the signature slot.
 *
 * @param {SealedSecret} key - The 32-byte private key; opened straight into the returned buffer.
 *
 * @returns {Buffer} The 12-byte header followed by the key (44 bytes). It holds the plaintext key, so the caller
 * zeroes it after sending.
 * @throws {Error} If the key is not 32 bytes.
 */
export function buildKeyImportData(key: SealedSecret): Buffer {
  if (key.length !== SECP256K1_KEY_BYTES) {
    throw new Error(OPENPGP_MESSAGES.privateKeyLength);
  }
  const data = Buffer.alloc(KEY_IMPORT_HEADER.length + key.length);
  KEY_IMPORT_HEADER.copy(data);
  try {
    key.openInto(data, KEY_IMPORT_HEADER.length);
  } catch (error) {
    data.fill(0);
    throw error;
  }
  return data;
}

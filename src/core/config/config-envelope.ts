import { CONFIG_MESSAGES } from '#src/core/config/config.messages.ts';
import type { RandomBytes } from '#src/shared/secrets/secrets.types.ts';
import { createHash, createCipheriv, createDecipheriv } from 'node:crypto';
import type { ConfigEnvelope, EncryptedConfigFile } from '#src/core/config/config.types.ts';
import {
  CONFIG_CIPHER,
  CONFIG_IV_BYTES,
  CONFIG_TAG_BYTES,
  CONFIG_ENVELOPE_VERSION,
} from '#src/core/config/config.constants.ts';

/**
 * The additional authenticated data of an envelope: its version, card and language, so changing any fails decryption.
 *
 * @param {Pick<ConfigEnvelope, 'version' | 'card' | 'language'>} envelope - The readable fields.
 *
 * @returns {Buffer} The JSON of those fields, as UTF-8; without a language it holds none.
 */
function associatedData(envelope: Pick<ConfigEnvelope, 'version' | 'card' | 'language'>): Buffer {
  return Buffer.from(
    JSON.stringify({ version: envelope.version, card: envelope.card, language: envelope.language }),
    'utf8',
  );
}

/**
 * Encrypts the configuration with AES-256-GCM under a new random IV.
 *
 * @param {Buffer} plain - The JSON of the protected settings (not modified; the caller zeroes it).
 * @param {Buffer} key - The 32-byte key (not modified; the caller zeroes it).
 * @param {Pick<ConfigEnvelope, 'card' | 'language'>} readable - The card that holds the key and the language, both left
 * readable.
 * @param {RandomBytes} random - Source of the IV.
 *
 * @returns {EncryptedConfigFile} The file to write.
 */
export function sealConfig(
  plain: Buffer,
  key: Buffer,
  readable: Pick<ConfigEnvelope, 'card' | 'language'>,
  random: RandomBytes,
): EncryptedConfigFile {
  const iv = random(CONFIG_IV_BYTES);
  const cipher = createCipheriv(CONFIG_CIPHER, key, iv, { authTagLength: CONFIG_TAG_BYTES });
  const header = { version: CONFIG_ENVELOPE_VERSION, card: readable.card, language: readable.language } as const;
  cipher.setAAD(associatedData(header));
  const data = Buffer.concat([cipher.update(plain), cipher.final()]);
  return {
    encrypted: {
      ...header,
      iv: iv.toString('base64'),
      tag: cipher.getAuthTag().toString('base64'),
      data: data.toString('base64'),
    },
  };
}

/**
 * Decrypts an encrypted configuration and checks its authentication tag.
 *
 * @param {EncryptedConfigFile} file - The validated file.
 * @param {Buffer} key - The 32-byte key (not modified; the caller zeroes it).
 *
 * @returns {Buffer} The JSON of the protected settings; the caller zeroes it.
 * @throws {Error} `CONFIG_MESSAGES.configTampered` if any byte of the envelope changed or the key is not the one that
 * encrypted it.
 */
export function openConfig(file: EncryptedConfigFile, key: Buffer): Buffer {
  const { encrypted } = file;
  const decipher = createDecipheriv(CONFIG_CIPHER, key, Buffer.from(encrypted.iv, 'base64'), {
    authTagLength: CONFIG_TAG_BYTES,
  });
  decipher.setAAD(associatedData(encrypted));
  decipher.setAuthTag(Buffer.from(encrypted.tag, 'base64'));
  const update = decipher.update(Buffer.from(encrypted.data, 'base64'));
  try {
    return Buffer.concat([update, decipher.final()]);
  } catch (error) {
    throw new Error(CONFIG_MESSAGES.configTampered, { cause: error });
  } finally {
    update.fill(0);
  }
}

/**
 * The digest the card keeps of the file as written.
 *
 * @param {string} text - The whole file text.
 *
 * @returns {Buffer} The 32-byte SHA-256 of its UTF-8 bytes.
 */
export function configDigest(text: string): Buffer {
  return createHash('sha256').update(text, 'utf8').digest();
}

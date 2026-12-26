import { CONFIG_MESSAGES } from '#src/core/config/config.messages.ts';
import type { ConfigKeyRecord } from '#src/core/config/config.types.ts';
import { CONFIG_KEY_BYTES, CONFIG_KEY_RECORD_LENGTH } from '#src/core/config/config.constants.ts';

/**
 * Reads the record private-use DO 0103 holds.
 *
 * @param {Buffer} bytes - What the card returned (not modified; the caller zeroes it).
 * @param {string} path - The configuration file, named in the error.
 *
 * @returns {ConfigKeyRecord} Copies of the key and the digest; the caller zeroes the key.
 * @throws {Error} `CONFIG_MESSAGES.noConfigKeyOnCard` unless `bytes` is exactly 64 bytes long.
 */
export function decodeConfigKeyRecord(bytes: Buffer, path: string): ConfigKeyRecord {
  if (bytes.length !== CONFIG_KEY_RECORD_LENGTH) {
    throw new Error(CONFIG_MESSAGES.noConfigKeyOnCard(path));
  }
  return {
    key: Buffer.from(bytes.subarray(0, CONFIG_KEY_BYTES)),
    digest: Buffer.from(bytes.subarray(CONFIG_KEY_BYTES)),
  };
}

/**
 * Writes a record as private-use DO 0103 holds it.
 *
 * @param {ConfigKeyRecord} record - The key and the digest (not modified).
 *
 * @returns {Buffer} A new 64-byte buffer, key then digest; the caller zeroes it.
 */
export function encodeConfigKeyRecord(record: ConfigKeyRecord): Buffer {
  return Buffer.concat([record.key, record.digest]);
}

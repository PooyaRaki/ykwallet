import type { Hex } from 'viem';
import { ENCODING_MESSAGES } from '#src/shared/encoding/encoding.messages.ts';
import {
  BYTE_MAX,
  HEX_RADIX,
  BITS_PER_BYTE,
  TWO_BYTE_TAG_MAX,
  HEX_CHARS_PER_BYTE,
} from '#src/shared/encoding/encoding.constants.ts';

/**
 * Encodes a buffer as a `0x`-prefixed hex string.
 *
 * @param {Buffer} buffer - The bytes to encode.
 *
 * @returns {Hex} Lower-case hex, e.g. `0x04ab`.
 */
export function bufferToHex(buffer: Buffer): Hex {
  return `0x${buffer.toString('hex')}`;
}

/**
 * Lower-cases the digits of a `0x`-prefixed hex string.
 *
 * @param {`0x${string}`} hex - The hex string; the `0x` prefix stays lower-case.
 *
 * @returns {Hex} The same value with lower-case digits.
 */
export function lowerCaseHex(hex: `0x${string}`): Hex {
  return `0x${hex.slice('0x'.length).toLowerCase()}`;
}

/**
 * Decodes a `0x`-prefixed hex string into bytes.
 *
 * @param {Hex} hex - The hex string.
 *
 * @returns {Buffer} The decoded bytes.
 */
export function hexToBuffer(hex: Hex): Buffer {
  return Buffer.from(hex.slice('0x'.length), 'hex');
}

/**
 * Formats an unsigned integer as zero-padded hex without a `0x` prefix.
 *
 * @param {bigint | number} value - A non-negative integer.
 * @param {number} byteLength - The minimum width in bytes.
 *
 * @returns {string} Lower-case hex string of exactly `byteLength * 2` characters (or longer if `value` does not fit).
 */
export function toPaddedHex(value: bigint | number, byteLength: number): string {
  return value.toString(HEX_RADIX).padStart(byteLength * HEX_CHARS_PER_BYTE, '0');
}

/**
 * Interprets bytes as a big-endian unsigned integer.
 *
 * @param {Buffer} buffer - The big-endian bytes.
 *
 * @returns {bigint} The integer; `0n` for an empty buffer.
 */
export function bufferToBigInt(buffer: Buffer): bigint {
  return buffer.reduce((accumulator, byte) => (accumulator << BigInt(BITS_PER_BYTE)) | BigInt(byte), 0n);
}

/**
 * Formats a data object tag as upper-case hex: 2 digits for a one-byte tag, 4 for a two-byte tag.
 *
 * @param {number} tag - Tag value (0 to 0xFFFF).
 *
 * @returns {string} E.g. `07`, `4F` or `5F50`.
 * @throws {Error} If `tag` is not an integer from 0 to 0xFFFF.
 */
export function formatTag(tag: number): string {
  if (!Number.isInteger(tag) || tag < 0 || tag > TWO_BYTE_TAG_MAX) {
    throw new Error(ENCODING_MESSAGES.invalidTag(tag));
  }
  return toPaddedHex(tag, tag > BYTE_MAX ? 2 : 1).toUpperCase();
}

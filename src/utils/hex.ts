import type { Hex } from 'viem';
import { HEX_RADIX, BITS_PER_BYTE, BYTE_MAX, HEX_CHARS_PER_BYTE, TWO_BYTE_TAG_MAX } from './encoding.constants.ts';

/**
 * Encodes a buffer as a `0x`-prefixed hex string.
 *
 * @param buffer - Bytes to encode.
 * @returns The hex string.
 */
export function bufferToHex(buffer: Buffer): Hex {
  return `0x${buffer.toString('hex')}`;
}

/**
 * Decodes a `0x`-prefixed hex string into bytes.
 *
 * @param hex - Hex string to decode.
 * @returns The decoded bytes.
 */
export function hexToBuffer(hex: Hex): Buffer {
  return Buffer.from(hex.slice('0x'.length), 'hex');
}

/**
 * Formats an unsigned integer as zero-padded hex without a `0x` prefix.
 *
 * @param value - Integer to format.
 * @param byteLength - Width of the output, in bytes.
 * @returns Lower-case hex string of exactly `byteLength * 2` characters (or longer if `value` does not fit).
 */
export function toPaddedHex(value: bigint | number, byteLength: number): string {
  return value.toString(HEX_RADIX).padStart(byteLength * HEX_CHARS_PER_BYTE, '0');
}

/**
 * Interprets bytes as a big-endian unsigned integer.
 *
 * @param buffer - Big-endian bytes.
 * @returns The integer value.
 */
export function bufferToBigInt(buffer: Buffer): bigint {
  return buffer.reduce((accumulator, byte) => (accumulator << BigInt(BITS_PER_BYTE)) | BigInt(byte), 0n);
}

/**
 * Formats a data object tag as upper-case hex: 2 digits for a one-byte tag, 4 for a two-byte tag.
 *
 * @param tag - Tag value (0 to 0xFFFF).
 * @returns E.g. `07`, `4F` or `5F50`.
 * @throws If `tag` is not an integer from 0 to 0xFFFF.
 */
export function formatTag(tag: number): string {
  if (!Number.isInteger(tag) || tag < 0 || tag > TWO_BYTE_TAG_MAX) {
    throw new Error(`Invalid data object tag ${tag}`);
  }
  return toPaddedHex(tag, tag > BYTE_MAX ? 2 : 1).toUpperCase();
}

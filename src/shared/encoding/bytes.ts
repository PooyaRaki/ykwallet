import { ENCODING_MESSAGES } from '#src/shared/encoding/encoding.messages.ts';

/**
 * Reads one byte from a buffer, throwing instead of returning `undefined` when out of range.
 *
 * @param {Buffer} buffer - The bytes to read from.
 * @param {number} index - Byte index; must be a non-negative integer (negative values never count from the end).
 *
 * @returns {number} The byte (0–255).
 * @throws {Error} If `index` is negative, not an integer, or outside the buffer (i.e. the card response is truncated).
 */
export function readByte(buffer: Buffer, index: number): number {
  const value = Number.isInteger(index) && index >= 0 ? buffer[index] : undefined;
  if (value === undefined) {
    throw new Error(ENCODING_MESSAGES.truncatedResponse(index, buffer.length));
  }
  return value;
}

/**
 * Concatenates byte values and buffers into a single buffer.
 *
 * @param {...(number | Buffer)} parts - Single bytes and buffers, in order.
 *
 * @returns {Buffer} A new buffer holding every part.
 */
export function concatBytes(...parts: readonly (number | Buffer)[]): Buffer {
  return Buffer.concat(parts.map((part) => (typeof part === 'number' ? Buffer.from([part]) : part)));
}

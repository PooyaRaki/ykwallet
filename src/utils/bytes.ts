/**
 * Reads one byte from a buffer, throwing instead of returning `undefined` when out of range.
 *
 * @param buffer - Buffer to read from.
 * @param index - Byte index; must be a non-negative integer (negative values never count from the end).
 * @returns The byte value.
 * @throws If `index` is negative, not an integer, or outside the buffer (i.e. the card response is truncated).
 */
export function readByte(buffer: Buffer, index: number): number {
  const value = Number.isInteger(index) && index >= 0 ? buffer[index] : undefined;
  if (value === undefined) {
    throw new Error(`Truncated card response (byte ${index} of ${buffer.length})`);
  }
  return value;
}

/**
 * Concatenates byte values and buffers into a single buffer.
 *
 * @param parts - Single bytes or buffers, in order.
 * @returns The concatenated buffer.
 */
export function concatBytes(...parts: readonly (number | Buffer)[]): Buffer {
  return Buffer.concat(parts.map((part) => (typeof part === 'number' ? Buffer.from([part]) : part)));
}

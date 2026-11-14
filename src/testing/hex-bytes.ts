/**
 * Decodes hex written as in the card specs (bytes optionally separated by spaces).
 *
 * @param {string} value - Hex digits, e.g. `90 00`.
 *
 * @returns {Buffer} The decoded bytes.
 */
export function hexBytes(value: string): Buffer {
  return Buffer.from(value.replaceAll(' ', ''), 'hex');
}

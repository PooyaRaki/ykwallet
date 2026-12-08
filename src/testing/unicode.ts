import { HEX_RADIX } from '#src/shared/encoding/encoding.constants.ts';

/**
 * Builds a character from its code point (a lone surrogate stays a single UTF-16 unit).
 *
 * @param {number} codePoint - The Unicode code point.
 *
 * @returns {string} The character.
 */
export function char(codePoint: number): string {
  return String.fromCodePoint(codePoint);
}

/**
 * The escape `toPrintable` writes for a code point.
 *
 * @param {number} codePoint - The Unicode code point.
 *
 * @returns {string} E.g. `\u{1b}`.
 */
export function escaped(codePoint: number): string {
  return `\\u{${codePoint.toString(HEX_RADIX)}}`;
}

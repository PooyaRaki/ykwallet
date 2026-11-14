// Builds invisible characters and their printable escapes for tests, so they stay visible in source files.
// Only imported by tests.

/** Radix of the escapes `toPrintable` writes. */
const HEX_RADIX = 16;

/** Code points used by display-safety tests. */
export const CODE_POINT = {
  BEL: 0x07,
  TAB: 0x09,
  LF: 0x0a,
  CR: 0x0d,
  ESC: 0x1b,
  DEL: 0x7f,
  CSI: 0x9b,
  NBSP: 0xa0,
  UNASSIGNED: 0x03_78,
  ZERO_WIDTH_SPACE: 0x20_0b,
  LINE_SEPARATOR: 0x20_28,
  PARAGRAPH_SEPARATOR: 0x20_29,
  RIGHT_TO_LEFT_OVERRIDE: 0x20_2e,
  LONE_SURROGATE: 0xd8_00,
  PRIVATE_USE: 0xe0_00,
} as const;

/**
 * Builds a character from its code point (a lone surrogate stays a single UTF-16 unit).
 *
 * @param codePoint - Code point.
 * @returns The character.
 */
export function char(codePoint: number): string {
  return String.fromCodePoint(codePoint);
}

/**
 * The escape `toPrintable` writes for a code point.
 *
 * @param codePoint - Code point.
 * @returns `\u{…}` in lower-case hex.
 */
export function escaped(codePoint: number): string {
  return `\\u{${codePoint.toString(HEX_RADIX)}}`;
}

/**
 * Code points that must never reach the terminal as is: controls (C0, DEL, C1), format characters (bidi overrides,
 * zero-width), surrogates, private-use and unassigned code points, line and paragraph separators, and every space
 * other than U+0020.
 */
const UNPRINTABLE =
  /[\p{Cc}\p{Cf}\p{Cs}\p{Co}\p{Cn}\p{Zl}\p{Zp}\u{a0}\u{1680}\u{2000}-\u{200a}\u{202f}\u{205f}\u{3000}]/gu;

/** Radix used to print an escaped code point. */
const HEX_RADIX = 16;

/**
 * Makes untrusted text safe to print on a terminal: every unprintable code point is replaced by a visible
 * `\u{…}` escape, so it can neither run terminal escape sequences nor hide or reorder what is shown.
 *
 * @param text - Untrusted text (reader names, card or PC/SC errors, decoded transaction fields).
 * @returns The text with only printable characters.
 */
export function toPrintable(text: string): string {
  return text.replaceAll(UNPRINTABLE, (character) => `\\u{${(character.codePointAt(0) ?? 0).toString(HEX_RADIX)}}`);
}

import { HEX_RADIX } from '#src/utils/encoding/encoding.constants.ts';
import { UNPRINTABLE } from '#src/utils/text/printable.constants.ts';
/**
 * Makes untrusted text safe to print on a terminal: every unprintable code point is replaced by a visible
 * `\u{…}` escape, so it can neither run terminal escape sequences nor hide or reorder what is shown.
 *
 * @param {string} text - Untrusted text (reader names, card or PC/SC errors, decoded transaction fields).
 *
 * @returns {string} The text with every unprintable code point escaped.
 */
export function toPrintable(text: string): string {
  return text.replaceAll(UNPRINTABLE, (character) => `\\u{${(character.codePointAt(0) ?? 0).toString(HEX_RADIX)}}`);
}

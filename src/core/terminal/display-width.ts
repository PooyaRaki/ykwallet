import { stripVTControlCharacters } from 'node:util';
import { WIDE_CODE_POINT } from '#src/core/terminal/style.constants.ts';

/**
 * Measures how many terminal columns text takes: escape codes take none, an emoji two, any other code point one.
 *
 * @param {string} text - One line, possibly painted.
 *
 * @returns {number} The width in columns.
 */
export function displayWidth(text: string): number {
  let width = 0;
  for (const character of stripVTControlCharacters(text)) {
    width += WIDE_CODE_POINT.test(character) ? 2 : 1;
  }
  return width;
}

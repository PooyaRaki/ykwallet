import { stripVTControlCharacters } from 'node:util';
import type { Paint, BoxOptions } from '#src/core/terminal/terminal.types.ts';
import { BOX, BULLET, HEADING_WIDTH, WIDE_CODE_POINT } from '#src/core/terminal/terminal.constants.ts';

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

/**
 * Puts an emoji or a coin symbol in front of a heading or box title.
 *
 * @param {string} emoji - One of `EMOJI`, or a painted `COIN_SYMBOL`.
 * @param {string} title - The title text.
 *
 * @returns {string} The emoji or symbol, a space and the title.
 */
export function emojiTitle(emoji: string, title: string): string {
  return `${emoji} ${title}`;
}

/**
 * Draws a section heading: a rule with the title in it, on its own line after a blank one.
 *
 * @param {string} title - The section title, usually starting with an emoji.
 * @param {Paint} paint - Colours the rule.
 *
 * @returns {string} The heading, starting and ending with a newline.
 */
export function sectionHeading(title: string, paint: Paint): string {
  const head = `${BOX.horizontal.repeat(2)} ${title} `;
  const rule = BOX.horizontal.repeat(Math.max(2, HEADING_WIDTH - displayWidth(head)));
  const line = `${head}${rule}`;
  return `\n${paint(line, 'heading')}\n`;
}

/**
 * Lays out one bulleted item: a bullet before its first line, and its other lines indented to sit under the text.
 *
 * @param {readonly string[]} item - The item's text, already broken into lines (at least one).
 *
 * @returns {string[]} The indented lines, without newlines.
 */
export function bulletLines(item: readonly string[]): string[] {
  return item.map((line, index) =>
    index === 0 ? `${BULLET.indent}${BULLET.mark} ${line}` : `${BULLET.indent}${BULLET.indent}${line}`,
  );
}

/**
 * Draws a rounded box around lines, one space of padding on each side, as wide as the widest line or the title.
 * Widths are measured on screen, so painted text and emojis keep the right border straight.
 *
 * @param {readonly string[]} lines - The content, one entry per line; already printable and painted.
 * @param {BoxOptions} options - The title and the colour of the border.
 * @param {Paint} paint - Colours the border.
 *
 * @returns {string} The box, ending with a newline.
 */
export function drawBox(lines: readonly string[], options: BoxOptions, paint: Paint): string {
  const titleWidth = options.title === undefined ? 0 : displayWidth(options.title) + 2;
  const inner = Math.max(titleWidth, ...lines.map(displayWidth));
  const title = options.title === undefined ? '' : ` ${options.title} `;
  const top = `${BOX.topLeft}${BOX.horizontal}${title}${BOX.horizontal.repeat(inner + 1 - displayWidth(title))}${BOX.topRight}`;
  const rows = lines.map(
    (line) =>
      `${paint(BOX.vertical, options.role)} ${line}${' '.repeat(inner - displayWidth(line))} ${paint(BOX.vertical, options.role)}`,
  );
  const bottom = `${BOX.bottomLeft}${BOX.horizontal.repeat(inner + 2)}${BOX.bottomRight}`;
  return `${[paint(top, options.role), ...rows, paint(bottom, options.role)].join('\n')}\n`;
}

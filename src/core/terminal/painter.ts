import { styleText } from 'node:util';
import type { Paint, StyleRole, TextOutput } from '#src/core/terminal/terminal.types.ts';
import { BRAND_COLOR, STYLE_FORMAT, TRUE_COLOR_COUNT } from '#src/core/terminal/terminal.constants.ts';

/**
 * Colours text by its role with escape codes, whatever the stream.
 *
 * @param {string} text - Printable text; untrusted text must go through `toPrintable` first.
 * @param {StyleRole} role - What the text means.
 *
 * @returns {string} The text wrapped in the role's escape codes.
 */
function colorPaint(text: string, role: StyleRole): string {
  return styleText(STYLE_FORMAT[role], text, { validateStream: false });
}

/**
 * Colours text as {@link colorPaint} does, but a coin in its exact brand colour.
 *
 * @param {string} text - Printable text; untrusted text must go through `toPrintable` first.
 * @param {StyleRole} role - What the text means.
 *
 * @returns {string} The text wrapped in the role's escape codes.
 */
function trueColorPaint(text: string, role: StyleRole): string {
  return role === 'bitcoin' || role === 'ethereum'
    ? styleText(['bold', BRAND_COLOR[role]], text, { validateStream: false })
    : colorPaint(text, role);
}

/**
 * Leaves text as it is: the painter for an output without colour.
 *
 * @param {string} text - The text.
 *
 * @returns {string} The same text.
 */
export function plainPaint(text: string): string {
  return text;
}

/**
 * Picks the painter for an output: colour only when the stream says it supports it. Node's TTY streams answer
 * `hasColors()` from the terminal and from `NO_COLOR` and `FORCE_COLOR`; a pipe, a file or a fake has no such method.
 *
 * @param {TextOutput} output - Where the painted text is written.
 *
 * @returns {Paint} {@link trueColorPaint} or {@link colorPaint}, by how many colours the stream shows, else
 * {@link plainPaint}.
 */
export function painterFor(output: TextOutput): Paint {
  if (output.hasColors?.() !== true) {
    return plainPaint;
  }
  return output.hasColors(TRUE_COLOR_COUNT) ? trueColorPaint : colorPaint;
}

/**
 * Writes one line in the colour of its role, when the output shows colour.
 *
 * @param {TextOutput} output - Where the line is written.
 * @param {string} text - The line, without its newline; untrusted text must go through `toPrintable` first.
 * @param {StyleRole} role - What the line means.
 */
export function writeLine(output: TextOutput, text: string, role: StyleRole): void {
  output.write(`${painterFor(output)(text, role)}\n`);
}

import { plainPaint } from '#src/core/terminal/painter.ts';
import { sectionHeading } from '#src/core/terminal/layout.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { YUBIKEY_MESSAGES } from '#src/core/yubikey/yubikey.messages.ts';

/**
 * What a visible prompt looks like on a screen without colour.
 *
 * @param {string} prompt - The prompt text as the code passes it.
 *
 * @returns {string} The prompt with its emoji.
 */
export function visiblePrompt(prompt: string): string {
  return `${EMOJI.answer} ${prompt}`;
}

/**
 * What a masked (secret) prompt looks like on a screen without colour.
 *
 * @param {string} prompt - The prompt text as the code passes it.
 *
 * @returns {string} The prompt with its emoji.
 */
export function maskedPrompt(prompt: string): string {
  return `${EMOJI.secret} ${prompt}`;
}

/**
 * The failure line `reportFailure` prints on a screen without colour.
 *
 * @param {string} message - The error message.
 *
 * @returns {string} The line, with its newline.
 */
export function errorLine(message: string): string {
  return `${EMOJI.error} Error: ${message}\n`;
}

/**
 * What the screen shows once the last user PIN is typed.
 *
 * @param {string} stderr - Everything written to the screen, without colour.
 *
 * @returns {string} The text after the PIN prompt's line; the whole text when no PIN was asked for.
 */
export function afterPin(stderr: string): string {
  return stderr.split(`${maskedPrompt(YUBIKEY_MESSAGES.pinPrompt)}\n`).at(-1) ?? '';
}

/**
 * A section heading as printed on a screen without colour.
 *
 * @param {string} title - The title, its emoji included.
 *
 * @returns {string} The heading, starting and ending with a newline.
 */
export function heading(title: string): string {
  return sectionHeading(title, plainPaint);
}

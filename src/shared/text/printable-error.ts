import { toPrintable } from '#src/shared/text/printable.ts';
import { errorMessage } from '#src/shared/text/error-message.ts';

/**
 * Gets the message of anything that was thrown as one line that is safe to print: it may carry card, PC/SC, file or
 * transaction text.
 *
 * @param {unknown} error - Whatever was thrown.
 *
 * @returns {string} The message, its line breaks turned into spaces and its unprintable characters escaped.
 */
export function printableError(error: unknown): string {
  return toPrintable(errorMessage(error).replaceAll(/\s*\n\s*/gu, ' '));
}

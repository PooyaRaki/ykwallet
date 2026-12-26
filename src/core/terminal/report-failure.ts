import { writeLine } from '#src/core/terminal/painter.ts';
import { printableError } from '#src/shared/text/printable-error.ts';
import type { TextOutput } from '#src/core/terminal/terminal.types.ts';
import { EMOJI, EXIT_CODE } from '#src/core/terminal/terminal.constants.ts';
import { TERMINAL_MESSAGES } from '#src/core/terminal/terminal.messages.ts';
import { InputCancelledError } from '#src/core/terminal/input-cancelled-error.ts';

/**
 * Tells whether the user cancelled: the error is a cancelled prompt, or was thrown because of one (its `cause`).
 *
 * @param {unknown} error - Whatever was thrown.
 *
 * @returns {boolean} `true` for a cancellation.
 */
function isCancellation(error: unknown): boolean {
  return error instanceof InputCancelledError || (error instanceof Error && error.cause instanceof InputCancelledError);
}

/**
 * Prints a failure as one printable line (messages may carry card, PC/SC or transaction text) and picks the exit code.
 * A cancellation is printed dimmed, without the `Error:` prefix.
 *
 * @param {unknown} error - Whatever was thrown.
 * @param {TextOutput} stderr - Where the line is printed.
 *
 * @returns {number} 130 for a cancelled prompt, 1 otherwise.
 */
export function reportFailure(error: unknown, stderr: TextOutput): number {
  const message = printableError(error);
  if (isCancellation(error)) {
    writeLine(stderr, message, 'muted');
    return EXIT_CODE.CANCELLED;
  }
  writeLine(stderr, `${EMOJI.error} ${TERMINAL_MESSAGES.errorPrefix}${message}`, 'danger');
  return EXIT_CODE.FAILURE;
}

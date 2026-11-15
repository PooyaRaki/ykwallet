import { painterFor } from '#src/terminal/painter.ts';
import { EMOJI } from '#src/terminal/style.constants.ts';
import type { PromptIo } from '#src/terminal/terminal.types.ts';
import { askYesNo } from '#src/features/setup/setup-confirm.ts';
import { EntryRefusedError } from '#src/terminal/entry-refused-error.ts';
import {
  MAX_ENTRY_ATTEMPTS,
  RETRY_ENTRY_QUESTION,
  TOO_MANY_ATTEMPTS_PREFIX,
} from '#src/features/setup/setup.constants.ts';

/**
 * Runs one attempt of `read`. On a refused entry it shows why and, while attempts are left, offers another try.
 *
 * @param {() => Promise<T>} read - Reads and checks the entry once; throws {@link EntryRefusedError} to refuse it.
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 * @param {number} attemptsLeft - Attempts left, this one included (at least 1).
 *
 * @returns {Promise<T>} What the first accepted attempt returns.
 * @throws {Error} "Gave up after 3 failed attempts: …" when the last attempt is refused, or the refusal itself when
 * the user declines to try again.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
async function attemptEntry<T>(read: () => Promise<T>, io: PromptIo, attemptsLeft: number): Promise<T> {
  try {
    return await read();
  } catch (error) {
    if (!(error instanceof EntryRefusedError)) {
      throw error;
    }
    if (attemptsLeft <= 1) {
      throw new Error(`${TOO_MANY_ATTEMPTS_PREFIX}${error.message}`, { cause: error });
    }
    io.stderr.write(`${painterFor(io.stderr)(`${EMOJI.unavailable} ${error.message}`, 'warning')}\n`);
    if (!(await askYesNo(RETRY_ENTRY_QUESTION, true, io))) {
      throw error;
    }
    return await attemptEntry(read, io, attemptsLeft - 1);
  }
}

/**
 * Reads an entry, offering to type it again (default yes) each time it is refused, up to 3 attempts in all.
 * Any other failure, such as Ctrl+C, ends at once.
 *
 * @param {() => Promise<T>} read - Reads and checks the entry once; throws {@link EntryRefusedError} to refuse it.
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @returns {Promise<T>} What the first accepted attempt returns.
 * @throws {Error} "Gave up after 3 failed attempts: …" when the third attempt is refused, or the refusal itself when
 * the user declines to try again.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
export function retryEntry<T>(read: () => Promise<T>, io: PromptIo): Promise<T> {
  return attemptEntry(read, io, MAX_ENTRY_ATTEMPTS);
}

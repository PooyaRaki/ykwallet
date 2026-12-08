import { painterFor } from '#src/core/terminal/painter.ts';
import { EMOJI } from '#src/core/terminal/style.constants.ts';
import type { PromptIo } from '#src/core/terminal/terminal.types.ts';
import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';
import { MAX_ENTRY_ATTEMPTS } from '#src/modules/setup/setup.constants.ts';
import { EntryRefusedError } from '#src/core/terminal/entry-refused-error.ts';

/**
 * Runs one attempt of `read`. On a refused entry it shows why and, while attempts are left, reads again.
 *
 * @param {() => Promise<T>} read - Reads and checks the entry once; throws {@link EntryRefusedError} to refuse it.
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 * @param {number} attemptsLeft - Attempts left, this one included (at least 1).
 *
 * @returns {Promise<T>} What the first accepted attempt returns.
 * @throws {Error} "Gave up after 3 failed attempts: …" when the last attempt is refused.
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
      throw new Error(SETUP_MESSAGES.tooManyAttempts(error.message), { cause: error });
    }
    io.stderr.write(`${painterFor(io.stderr)(`${EMOJI.unavailable} ${error.message}`, 'warning')}\n`);
    return await attemptEntry(read, io, attemptsLeft - 1);
  }
}

/**
 * Reads an entry, and reads it again each time it is refused (the reason is shown first), up to 3 attempts in all.
 * Any other failure, such as Ctrl+C, ends at once.
 *
 * @param {() => Promise<T>} read - Reads and checks the entry once; throws {@link EntryRefusedError} to refuse it.
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @returns {Promise<T>} What the first accepted attempt returns.
 * @throws {Error} "Gave up after 3 failed attempts: …" when the third attempt is refused.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
export function retryEntry<T>(read: () => Promise<T>, io: PromptIo): Promise<T> {
  return attemptEntry(read, io, MAX_ENTRY_ATTEMPTS);
}

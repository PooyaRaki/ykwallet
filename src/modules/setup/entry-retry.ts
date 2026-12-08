import { writeLine } from '#src/core/terminal/painter.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import type { PromptIo } from '#src/core/terminal/terminal.types.ts';
import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';
import { MAX_ENTRY_ATTEMPTS } from '#src/modules/setup/setup.constants.ts';
import { EntryRefusedError } from '#src/core/terminal/entry-refused-error.ts';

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
export async function retryEntry<T>(read: () => Promise<T>, io: PromptIo): Promise<T> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await read();
    } catch (error) {
      if (!(error instanceof EntryRefusedError)) {
        throw error;
      }
      if (attempt >= MAX_ENTRY_ATTEMPTS) {
        throw new Error(SETUP_MESSAGES.tooManyAttempts(error.message), { cause: error });
      }
      writeLine(io.stderr, `${EMOJI.unavailable} ${error.message}`, 'warning');
    }
  }
}

import { readMaskedInput } from '#src/core/terminal/tty-input.ts';
import { TERMINAL_MESSAGES } from '#src/core/terminal/terminal.messages.ts';
import { EntryRefusedError } from '#src/core/terminal/entry-refused-error.ts';
import type { PromptIo, ConfirmedEntryRequest } from '#src/core/terminal/terminal.types.ts';

/**
 * Reads a secret again and checks it against the first entry; the second entry is zeroed on every path.
 *
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 * @param {ConfirmedEntryRequest} request - The repeat prompt, the label and the maximum length.
 * @param {Buffer} first - The first entry; left unchanged, the caller zeroes it.
 * @param {(entry: Buffer) => void} validate - Throws {@link EntryRefusedError} if the entry is not acceptable.
 *
 * @throws {EntryRefusedError} "The two entries do not match", an entry too long, or what `validate` throws.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
async function confirmEntry(
  io: PromptIo,
  request: ConfirmedEntryRequest,
  first: Buffer,
  validate: (entry: Buffer) => void,
): Promise<void> {
  const { repeatPrompt, label, maxBytes } = request;
  const second = await readMaskedInput(io.terminal, io.stderr, { prompt: repeatPrompt, label, maxBytes });
  try {
    if (!first.equals(second)) {
      throw new EntryRefusedError(TERMINAL_MESSAGES.entriesDiffer);
    }
  } finally {
    second.fill(0);
  }
  validate(first);
}

/**
 * Reads a secret twice and checks it. Every buffer that is not returned is zeroed, also when a read or a check throws.
 *
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 * @param {ConfirmedEntryRequest} request - Prompts and the maximum length.
 * @param {(entry: Buffer) => void} validate - Throws {@link EntryRefusedError} if the entry is not acceptable; it
 * must not put the entry into the error.
 *
 * @returns {Promise<Buffer>} The first entry; the caller must zero it.
 * @throws {EntryRefusedError} "The two entries do not match", an entry too long, or what `validate` throws.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
export async function readConfirmed(
  io: PromptIo,
  request: ConfirmedEntryRequest,
  validate: (entry: Buffer) => void,
): Promise<Buffer> {
  const { prompt, label, maxBytes } = request;
  const first = await readMaskedInput(io.terminal, io.stderr, { prompt, label, maxBytes });
  try {
    await confirmEntry(io, request, first, validate);
    return first;
  } catch (error) {
    first.fill(0);
    throw error;
  }
}

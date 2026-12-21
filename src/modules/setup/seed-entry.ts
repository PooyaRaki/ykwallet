// The typed words never become strings: each entry is read into a buffer, turned into its wordlist index and zeroed.
import { painterFor } from '#src/core/terminal/painter.ts';
import { retryEntry } from '#src/core/terminal/entry-retry.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { readMaskedInput } from '#src/core/terminal/tty-input.ts';
import type { PromptIo } from '#src/core/terminal/terminal.types.ts';
import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';
import { emojiTitle, sectionHeading } from '#src/core/terminal/layout.ts';
import { EntryRefusedError } from '#src/core/terminal/entry-refused-error.ts';
import { wordIndexOf, assertValidMnemonic } from '#src/core/crypto/mnemonic.ts';
import { RESTORED_WORD_COUNT, SEED_WORD_MAX_BYTES } from '#src/core/crypto/crypto.constants.ts';

/**
 * Reads one word, shown as one `*` per letter, and gives its wordlist index. The typed bytes are zeroed on every path.
 *
 * @param {number} position - 1-based position of the word in the phrase, for the prompt.
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @returns {Promise<number>} The index into the English wordlist.
 * @throws {EntryRefusedError} If the entry is not a word of the list, or has a control key.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
async function readWord(position: number, io: PromptIo): Promise<number> {
  const entry = await readMaskedInput(io.terminal, io.stderr, {
    prompt: SETUP_MESSAGES.seedWordPrompt(position, RESTORED_WORD_COUNT),
    label: SETUP_MESSAGES.seedWordLabel,
    maxBytes: SEED_WORD_MAX_BYTES,
    showsLength: true,
  });
  try {
    const index = wordIndexOf(entry);
    if (index === undefined) {
      throw new EntryRefusedError(SETUP_MESSAGES.seedWordUnknown);
    }
    return index;
  } finally {
    entry.fill(0);
  }
}

/**
 * Reads the 24 words of a seed phrase, one masked prompt each, without checking the phrase.
 *
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @returns {Promise<Uint16Array>} 24 indices into the English wordlist; the caller zeroes them.
 * @throws {Error} The give-up error if one word is refused 3 times; the indices read so far are zeroed.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D; the indices read so far are zeroed.
 */
async function readWords(io: PromptIo): Promise<Uint16Array> {
  const words = new Uint16Array(RESTORED_WORD_COUNT);
  try {
    for (let position = 0; position < RESTORED_WORD_COUNT; position += 1) {
      words[position] = await retryEntry(() => readWord(position + 1, io), io);
    }
  } catch (error) {
    words.fill(0);
    throw error;
  }
  return words;
}

/**
 * Reads the 24 words of a seed phrase, one masked prompt each, and checks the phrase. A word not in the list is asked
 * again at once, up to 3 attempts. Each letter typed shows as `*`, and no error names a word.
 *
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @returns {Promise<Uint16Array>} 24 indices into the English wordlist; the caller zeroes them.
 * @throws {Error} `SETUP_MESSAGES.invalidSeedPhrase` if the checksum is wrong (the indices are zeroed first), or the
 * give-up error if one word is refused 3 times.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D; the indices read so far are zeroed.
 */
export async function readSeedPhrase(io: PromptIo): Promise<Uint16Array> {
  const paint = painterFor(io.stderr);
  io.stderr.write(
    `${sectionHeading(emojiTitle(EMOJI.seed, SETUP_MESSAGES.seedEntryTitle), paint)}${paint(SETUP_MESSAGES.seedEntryExplanation, 'muted')}`,
  );
  const words = await readWords(io);
  try {
    assertValidMnemonic(words);
  } catch (error) {
    words.fill(0);
    throw new Error(SETUP_MESSAGES.invalidSeedPhrase, { cause: error });
  }
  return words;
}

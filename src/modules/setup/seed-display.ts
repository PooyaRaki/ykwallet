// The seed words reach the screen without ever being in a string: the grid is laid out with NUL slots in place of the
// words, copied into a byte buffer, filled with the words there, written as bytes, and zeroed once the user is done.
import { drawBox } from '#src/core/terminal/layout.ts';
import { painterFor } from '#src/core/terminal/painter.ts';
import { wordlist } from '@scure/bip39/wordlists/english.js';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { readVisibleLine } from '#src/core/terminal/tty-input.ts';
import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';
import { SEED_WORD_MAX_BYTES } from '#src/core/crypto/crypto.constants.ts';
import { InvalidAnswerError } from '#src/core/terminal/invalid-answer-error.ts';
import type { PromptIo, TerminalIo, TerminalOutput } from '#src/core/terminal/terminal.types.ts';
import { CLEAR_SCREEN, SEED_COLUMNS, SEED_WORD_SLOT } from '#src/modules/setup/setup.constants.ts';

/**
 * Asks once for `done`.
 *
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @returns {Promise<string>} What was typed: a prefix of `done`, possibly empty.
 * @throws {InvalidAnswerError} If a character is typed that cannot be part of `done`.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
function askDone(io: PromptIo): Promise<string> {
  return readVisibleLine(io.terminal, io.stderr, {
    prompt: SETUP_MESSAGES.seedDonePrompt,
    label: SETUP_MESSAGES.confirmationLabel,
    validAnswers: [SETUP_MESSAGES.seedDoneAnswer],
  });
}

/**
 * Asks for `done` until it is typed, ignoring other answers.
 *
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 * @throws {Error} If the terminal input closes.
 */
async function waitForDone(io: PromptIo): Promise<void> {
  let isConfirmed = false;
  while (!isConfirmed) {
    try {
      isConfirmed = (await askDone(io)) === SETUP_MESSAGES.seedDoneAnswer;
    } catch (error) {
      if (!(error instanceof InvalidAnswerError)) {
        throw error;
      }
    }
  }
}

/**
 * Writes one word over the next slot of a laid-out screen, padded with spaces to the slot width.
 *
 * @param {Buffer} screen - The laid-out screen bytes; changed in place.
 * @param {number} index - The word's index into the English wordlist.
 * @param {number} from - Where to look for the next slot, in bytes.
 *
 * @returns {number} Where the slot after this one may start.
 * @throws {Error} If the word is missing or too long for its slot, or no slot is left.
 */
function fillNextSlot(screen: Buffer, index: number, from: number): number {
  const word = wordlist[index];
  const slot = screen.indexOf(SEED_WORD_SLOT, from, 'utf8');
  if (word === undefined || word.length > SEED_WORD_MAX_BYTES || slot === -1) {
    throw new Error(SETUP_MESSAGES.seedGridMismatch);
  }
  screen.fill(' ', slot, slot + SEED_WORD_MAX_BYTES);
  screen.write(word, slot, 'ascii');
  return slot + SEED_WORD_MAX_BYTES;
}

/**
 * Lays out the seed screen, with an empty slot for each word: the boxed grid, then the note under it.
 *
 * @param {number} wordCount - How many words the seed has.
 * @param {TerminalOutput} stderr - Where the screen is shown; it must be a terminal.
 *
 * @returns {string} The screen, holding no word.
 * @throws {Error} If stderr is not a terminal.
 */
function seedLayout(wordCount: number, stderr: TerminalOutput): string {
  if (stderr.isTTY !== true) {
    throw new Error(SETUP_MESSAGES.stderrRedirected);
  }
  const paint = painterFor(stderr);
  const grid = drawBox(
    gridRows(wordCount),
    { title: `${EMOJI.seed} ${SETUP_MESSAGES.seedTitle}`, role: 'warning' },
    paint,
  );
  return `\n${grid}\n${paint(SETUP_MESSAGES.seedNote, 'warning')}`;
}

/**
 * Lays out the rows of the seed grid, numbered cells 4 to a row, with a NUL slot where each word goes.
 *
 * @param {number} wordCount - How many words the grid holds.
 *
 * @returns {string[]} The rows; they hold no word, only numbers, spaces and slots.
 */
export function gridRows(wordCount: number): string[] {
  const numberWidth = `${wordCount}.`.length;
  const cells = Array.from({ length: wordCount }, (_, index) => {
    const number = `${index + 1}.`;
    return `${number.padEnd(numberWidth)} ${SEED_WORD_SLOT}`;
  });
  const rows: string[] = [];
  for (let start = 0; start < cells.length; start += SEED_COLUMNS) {
    rows.push(`  ${cells.slice(start, start + SEED_COLUMNS).join('  ')}`);
  }
  return rows;
}

/**
 * Writes each word over the next slot of a laid-out screen, padded with spaces to the slot width.
 *
 * @param {Buffer} screen - The laid-out screen bytes; changed in place.
 * @param {Uint16Array} words - Indices into the English wordlist, one per slot; left unchanged.
 *
 * @throws {Error} If a word is missing or too long for its slot, or the slots and words do not match up.
 */
export function fillSlots(screen: Buffer, words: Uint16Array): void {
  let from = 0;
  for (const index of words) {
    from = fillNextSlot(screen, index, from);
  }
  if (screen.indexOf(SEED_WORD_SLOT, from, 'utf8') >= 0) {
    throw new Error(SETUP_MESSAGES.seedGridMismatch);
  }
}

/**
 * Shows the seed words in a numbered grid until `done` is typed, then clears the screen and scrollback and zeroes the
 * bytes the words were written from. The words never exist as a string.
 *
 * @param {Uint16Array} words - Indices into the English wordlist; left unchanged, the caller zeroes them.
 * @param {TerminalIo} io - The terminal to read from, and stderr, which must be a terminal.
 *
 * @throws {Error} If stderr is not a terminal (nothing is shown), or the terminal input closes.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
export async function showSeed(words: Uint16Array, io: TerminalIo): Promise<void> {
  const layout = seedLayout(words.length, io.stderr);
  const screen = Buffer.alloc(Buffer.byteLength(layout));
  try {
    screen.write(layout);
    fillSlots(screen, words);
    io.stderr.write(screen);
    await waitForDone(io);
  } finally {
    io.stderr.write(CLEAR_SCREEN);
    screen.fill(0);
  }
}

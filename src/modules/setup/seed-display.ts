// The seed words reach the screen without ever being in a string: the grid is laid out with NUL slots in place of the
// words, copied into a byte buffer, filled with the words there, written as bytes, and zeroed once the user is done.
import { drawBox } from '#src/core/terminal/layout.ts';
import { painterFor } from '#src/core/terminal/painter.ts';
import { EMOJI } from '#src/core/terminal/style.constants.ts';
import { readVisibleLine } from '#src/core/terminal/tty-input.ts';
import { CLEAR_SCREEN } from '#src/modules/setup/setup.constants.ts';
import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';
import { gridRows, fillSlots } from '#src/modules/setup/seed-grid.ts';
import { InvalidAnswerError } from '#src/core/terminal/invalid-answer-error.ts';
import type { PromptIo, TerminalIo } from '#src/core/terminal/terminal.types.ts';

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
  let confirmed = false;
  while (!confirmed) {
    try {
      confirmed = (await askDone(io)) === SETUP_MESSAGES.seedDoneAnswer;
    } catch (error) {
      if (!(error instanceof InvalidAnswerError)) {
        throw error;
      }
    }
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
  if (io.stderr.isTTY !== true) {
    throw new Error(SETUP_MESSAGES.stderrRedirected);
  }
  const paint = painterFor(io.stderr);
  const grid = drawBox(
    gridRows(words.length),
    { title: `${EMOJI.seed} ${SETUP_MESSAGES.seedTitle}`, role: 'warning' },
    paint,
  );
  const layout = `\n${grid}\n${paint(SETUP_MESSAGES.seedNote, 'warning')}`;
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

import { drawBox } from '#src/terminal/layout.ts';
import { painterFor } from '#src/terminal/painter.ts';
import { EMOJI } from '#src/terminal/style.constants.ts';
import { readVisibleLine } from '#src/terminal/tty-input.ts';
import type { PromptIo } from '#src/terminal/terminal.types.ts';
import { InvalidAnswerError } from '#src/terminal/invalid-answer-error.ts';
import {
  SEED_NOTE,
  SEED_TITLE,
  CLEAR_SCREEN,
  SEED_COLUMNS,
  SEED_DONE_ANSWER,
  SEED_DONE_PROMPT,
} from '#src/features/setup/setup.constants.ts';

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
    prompt: SEED_DONE_PROMPT,
    label: 'Confirmation',
    validAnswers: [SEED_DONE_ANSWER],
  });
}

/**
 * Lays out the mnemonic as a numbered grid, filled row by row.
 *
 * @param {string} mnemonic - The words, separated by single spaces.
 *
 * @returns {string} One line per row, each entry `N. word` with the word padded to the longest one; no trailing spaces.
 */
export function formatSeed(mnemonic: string): string {
  const words = mnemonic.split(' ');
  const wordWidth = Math.max(...words.map((word) => word.length));
  const numberWidth = `${words.length}.`.length;
  const cells = words.map((word, index) => `${`${index + 1}.`.padEnd(numberWidth)} ${word.padEnd(wordWidth)}`);
  const rows: string[] = [];
  for (let start = 0; start < cells.length; start += SEED_COLUMNS) {
    rows.push(`  ${cells.slice(start, start + SEED_COLUMNS).join('  ')}`.trimEnd());
  }
  return rows.join('\n');
}

/**
 * Shows the seed words, waits until the user types `done`, then erases the screen and the scrollback. The screen is
 * erased also when the wait is cancelled, so the words never stay in the scrollback. Any answer other than `done`
 * (a prefix of it, or a typo) is asked again; Ctrl+C, Ctrl+D or a closed terminal abort.
 *
 * @param {string} mnemonic - The 24 words; it is printed to the terminal only.
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 * @throws {Error} If the terminal input closes.
 */
export async function showSeed(mnemonic: string, io: PromptIo): Promise<void> {
  const paint = painterFor(io.stderr);
  const grid = drawBox(
    formatSeed(mnemonic).split('\n'),
    { title: `${EMOJI.seed} ${SEED_TITLE}`, role: 'warning' },
    paint,
  );
  io.stderr.write(`\n${grid}\n${paint(SEED_NOTE, 'warning')}`);
  try {
    let confirmed = false;
    while (!confirmed) {
      try {
        // biome-ignore lint/performance/noAwaitInLoops: each ask must finish before the next one starts.
        confirmed = (await askDone(io)) === SEED_DONE_ANSWER;
      } catch (error) {
        if (!(error instanceof InvalidAnswerError)) {
          throw error;
        }
      }
    }
  } finally {
    io.stderr.write(CLEAR_SCREEN);
  }
}

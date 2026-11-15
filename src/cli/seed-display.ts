import { readVisibleLine } from '#src/cli/tty-input.ts';
import { CLEAR_SCREEN, SEED_COLUMNS, SEED_DONE_ANSWER, SEED_DONE_PROMPT, SEED_NOTE } from '#src/cli/setup.constants.ts';
import type { PromptIo } from '#src/types/cli.types.ts';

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
 * erased also when the wait fails or is cancelled, so the words never stay in the scrollback.
 *
 * @param {string} mnemonic - The 24 words; it is printed to the terminal only.
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 * @throws {Error} If a character is typed that cannot be part of `done`.
 */
export async function showSeed(mnemonic: string, io: PromptIo): Promise<void> {
  io.stderr.write(`\n${formatSeed(mnemonic)}\n\n${SEED_NOTE}`);
  try {
    let answer = '';
    while (answer !== SEED_DONE_ANSWER) {
      answer = await readVisibleLine(io.terminal, io.stderr, {
        prompt: SEED_DONE_PROMPT,
        label: 'Confirmation',
        validAnswers: [SEED_DONE_ANSWER],
      });
    }
  } finally {
    io.stderr.write(CLEAR_SCREEN);
  }
}

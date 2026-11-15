import { painterFor } from '#src/terminal/painter.ts';
import { EMOJI } from '#src/terminal/style.constants.ts';
import { sectionHeading } from '#src/terminal/layout.ts';
import { readVisibleLine } from '#src/terminal/tty-input.ts';
import type { PromptIo } from '#src/terminal/terminal.types.ts';
import { askYesNo } from '#src/features/setup/setup-confirm.ts';
import type { KeyOrigin } from '#src/features/setup/setup.types.ts';
import { InvalidAnswerError } from '#src/terminal/invalid-answer-error.ts';
import {
  KEY_ORIGIN_TITLE,
  KEY_ORIGIN_PROMPT,
  KEY_ORIGIN_ANSWERS,
  KEY_ORIGIN_OPTIONS,
  NO_BACKUP_QUESTION,
  SETUP_ABORTED_MESSAGE,
} from '#src/features/setup/setup.constants.ts';

/**
 * Asks once for `1` or `2`.
 *
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @returns {Promise<KeyOrigin | undefined>} The origin of the answer, or `undefined` for an empty line.
 * @throws {InvalidAnswerError} If a character is typed that cannot be part of an answer.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
async function askOnce(io: PromptIo): Promise<KeyOrigin | undefined> {
  const answer = await readVisibleLine(io.terminal, io.stderr, {
    prompt: KEY_ORIGIN_PROMPT,
    label: 'Answer',
    validAnswers: Object.keys(KEY_ORIGIN_ANSWERS),
  });
  return Object.entries(KEY_ORIGIN_ANSWERS).find(([typed]) => typed === answer)?.[1];
}

/**
 * Shows the two places the key can be made, with what each means for the backup, and asks until the user picks one.
 * There is no default: an empty line or any other answer is asked again.
 *
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @returns {Promise<KeyOrigin>} `seed` for a key made on this computer, `card` for one generated on the YubiKey.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 * @throws {Error} If the terminal input closes.
 */
export async function askKeyOrigin(io: PromptIo): Promise<KeyOrigin> {
  io.stderr.write(`${sectionHeading(`${EMOJI.key} ${KEY_ORIGIN_TITLE}`, painterFor(io.stderr))}${KEY_ORIGIN_OPTIONS}`);
  let origin: KeyOrigin | undefined;
  while (origin === undefined) {
    try {
      // biome-ignore lint/performance/noAwaitInLoops: each ask must finish before the next one starts.
      origin = await askOnce(io);
    } catch (error) {
      if (!(error instanceof InvalidAnswerError)) {
        throw error;
      }
    }
  }
  return origin;
}

/**
 * Asks once more, before anything is written, whether to generate a key on the card that cannot be backed up.
 *
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @throws {Error} "Setup aborted by user" on `n` or an empty line; an invalid-answer error on anything else.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
export async function confirmNoBackup(io: PromptIo): Promise<void> {
  if (!(await askYesNo(NO_BACKUP_QUESTION, false, io))) {
    throw new Error(SETUP_ABORTED_MESSAGE);
  }
}

import { painterFor } from '#src/core/terminal/painter.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { readVisibleLine } from '#src/core/terminal/tty-input.ts';
import type { KeyOrigin } from '#src/modules/setup/setup.types.ts';
import { isAnsweredYes } from '#src/core/terminal/yes-no-prompt.ts';
import type { PromptIo } from '#src/core/terminal/terminal.types.ts';
import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';
import { emojiTitle, sectionHeading } from '#src/core/terminal/layout.ts';
import { KEY_ORIGIN_ANSWERS } from '#src/modules/setup/setup.constants.ts';
import { InvalidAnswerError } from '#src/core/terminal/invalid-answer-error.ts';

/**
 * Asks once for `1`, `2` or `3`.
 *
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @returns {Promise<KeyOrigin | undefined>} The origin of the answer, or `undefined` for an empty line.
 * @throws {InvalidAnswerError} If a character is typed that cannot be part of an answer.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
async function askOnce(io: PromptIo): Promise<KeyOrigin | undefined> {
  const answer = await readVisibleLine(io.terminal, io.stderr, {
    prompt: SETUP_MESSAGES.keyOriginPrompt,
    label: SETUP_MESSAGES.answerLabel,
    validAnswers: Object.keys(KEY_ORIGIN_ANSWERS),
  });
  return Object.entries(KEY_ORIGIN_ANSWERS).find(([typed]) => typed === answer)?.[1];
}

/**
 * Shows where the key can come from, with what each means for the backup, and asks until the user picks one.
 * There is no default: an empty line or any other answer is asked again.
 *
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @returns {Promise<KeyOrigin>} `seed` for a new key made on this computer, `card` for one generated on the YubiKey,
 * `restore` for a key restored from its seed phrase.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 * @throws {Error} If the terminal input closes.
 */
export async function askKeyOrigin(io: PromptIo): Promise<KeyOrigin> {
  io.stderr.write(
    `${sectionHeading(emojiTitle(EMOJI.key, SETUP_MESSAGES.keyOriginTitle), painterFor(io.stderr))}${SETUP_MESSAGES.keyOriginOptions}`,
  );
  let origin: KeyOrigin | undefined;
  while (origin === undefined) {
    try {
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
  if (!(await isAnsweredYes(SETUP_MESSAGES.noBackupQuestion, false, io))) {
    throw new Error(SETUP_MESSAGES.aborted);
  }
}

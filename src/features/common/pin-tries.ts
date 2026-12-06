import { painterFor } from '#src/terminal/painter.ts';
import { EMOJI } from '#src/terminal/style.constants.ts';
import { readVisibleLine } from '#src/terminal/tty-input.ts';
import type { PromptIo } from '#src/terminal/terminal.types.ts';
import {
  PIN_TRIES_LABEL,
  LAST_PIN_TRY_ANSWER,
  LAST_PIN_TRY_PROMPT,
  PIN_BLOCKED_MESSAGE,
} from '#src/features/common/common.constants.ts';

/**
 * Runs right before the PIN prompt: prints the remaining PIN tries and, on the last try, requires the user to type
 * `yes` first, so a mistyped PIN does not block the card unnoticed. A blocked PIN is refused earlier, by the card
 * policy gate; it is refused here too, as a second line of defence.
 *
 * @param {number} triesLeft - Tries the card reports as remaining for the PIN.
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @throws {Error} If the PIN is blocked, or on the last try if the answer is not `yes`.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
export async function confirmPinTries(triesLeft: number, io: PromptIo): Promise<void> {
  const line = `${EMOJI.tries} ${PIN_TRIES_LABEL}: ${triesLeft}`;
  io.stderr.write(`${triesLeft > 1 ? line : painterFor(io.stderr)(line, 'danger')}\n`);
  if (triesLeft === 0) {
    throw new Error(PIN_BLOCKED_MESSAGE);
  }
  if (triesLeft > 1) {
    return;
  }
  const answer = await readVisibleLine(io.terminal, io.stderr, {
    prompt: LAST_PIN_TRY_PROMPT,
    label: 'Last PIN try confirmation',
    validAnswers: [LAST_PIN_TRY_ANSWER],
  });
  if (answer !== LAST_PIN_TRY_ANSWER) {
    throw new Error('PIN entry aborted by user');
  }
}

import { painterFor } from '#src/terminal/painter.ts';
import { EMOJI } from '#src/terminal/style.constants.ts';
import { readVisibleLine } from '#src/terminal/tty-input.ts';
import type { PromptIo } from '#src/terminal/terminal.types.ts';
import type { PinReference } from '#src/protocol/openpgp/card.types.ts';
import { PIN_TRIES_COPY, LAST_PIN_TRY_ANSWER } from '#src/features/common/common.constants.ts';

/**
 * Runs right before the PIN prompt: prints the remaining PIN tries and, on the last try, requires the user to type
 * `yes` first, so a mistyped PIN does not block the card unnoticed. A blocked PIN is refused earlier, by the card
 * policy gate; it is refused here too, as a second line of defence.
 *
 * @param {number} triesLeft - Tries the card reports as remaining for the PIN.
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 * @param {PinReference} [reference] - Which PIN the tries belong to; picks the wording (default `user`).
 *
 * @throws {Error} If the PIN is blocked, or on the last try if the answer is not `yes`.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
export async function confirmPinTries(
  triesLeft: number,
  io: PromptIo,
  reference: PinReference = 'user',
): Promise<void> {
  const copy = PIN_TRIES_COPY[reference];
  const line = `${EMOJI.tries} ${copy.triesLabel}: ${triesLeft}`;
  io.stderr.write(`${triesLeft > 1 ? line : painterFor(io.stderr)(line, 'danger')}\n`);
  if (triesLeft === 0) {
    throw new Error(copy.blockedMessage);
  }
  if (triesLeft > 1) {
    return;
  }
  const answer = await readVisibleLine(io.terminal, io.stderr, {
    prompt: copy.lastTryPrompt,
    label: 'Last PIN try confirmation',
    validAnswers: [LAST_PIN_TRY_ANSWER],
  });
  if (answer !== LAST_PIN_TRY_ANSWER) {
    throw new Error('PIN entry aborted by user');
  }
}

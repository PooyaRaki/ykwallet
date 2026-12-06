import { painterFor } from '#src/terminal/painter.ts';
import { EMOJI } from '#src/terminal/style.constants.ts';
import { readVisibleLine } from '#src/terminal/tty-input.ts';
import type { PromptIo } from '#src/terminal/terminal.types.ts';
import { COMMON_MESSAGES } from '#src/features/common/common.messages.ts';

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
  const line = `${EMOJI.tries} ${COMMON_MESSAGES.pinTriesLabel}: ${triesLeft}`;
  io.stderr.write(`${triesLeft > 1 ? line : painterFor(io.stderr)(line, 'danger')}\n`);
  if (triesLeft === 0) {
    throw new Error(COMMON_MESSAGES.pinBlocked);
  }
  if (triesLeft > 1) {
    return;
  }
  const answer = await readVisibleLine(io.terminal, io.stderr, {
    prompt: COMMON_MESSAGES.lastPinTryPrompt,
    label: COMMON_MESSAGES.lastPinTryLabel,
    validAnswers: [COMMON_MESSAGES.lastPinTryAnswer],
  });
  if (answer !== COMMON_MESSAGES.lastPinTryAnswer) {
    throw new Error(COMMON_MESSAGES.pinEntryAborted);
  }
}

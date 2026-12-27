import { painterFor } from '#src/core/terminal/painter.ts';
import type { PinEntry } from '#src/core/card/card.types.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { readVisibleLine } from '#src/core/terminal/tty-input.ts';
import type { PromptIo } from '#src/core/terminal/terminal.types.ts';
import { PIN_TRIES_TEXT } from '#src/core/yubikey/yubikey.constants.ts';
import { YUBIKEY_MESSAGES } from '#src/core/yubikey/yubikey.messages.ts';

/**
 * Runs right before the PIN prompt: prints the remaining PIN tries and, on the last try, requires the user to type
 * `yes` first, so a mistyped PIN does not block the card unnoticed. A blocked PIN is refused earlier, before its prompt
 * is reached; it is refused here too, as a second line of defence.
 *
 * @param {Pick<PinEntry, 'reference' | 'blockedMessage'>} pin - Which PIN is about to be asked for, and the error when
 * it is blocked.
 * @param {number} triesLeft - Tries the card reports as remaining for the PIN.
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @throws {Error} If the PIN is blocked, or on the last try if the answer is not `yes`.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
export async function confirmPinTries(
  { reference, blockedMessage }: Pick<PinEntry, 'reference' | 'blockedMessage'>,
  triesLeft: number,
  io: PromptIo,
): Promise<void> {
  const { label, lastTryPrompt } = PIN_TRIES_TEXT[reference];
  const line = `${EMOJI.tries} ${label}: ${triesLeft}`;
  io.stderr.write(`${triesLeft > 1 ? line : painterFor(io.stderr)(line, 'danger')}\n`);
  if (triesLeft === 0) {
    throw new Error(blockedMessage);
  }
  if (triesLeft > 1) {
    return;
  }
  const answer = await readVisibleLine(io.terminal, io.stderr, {
    prompt: lastTryPrompt,
    label: YUBIKEY_MESSAGES.lastPinTryLabel,
    validAnswers: [YUBIKEY_MESSAGES.lastPinTryAnswer],
  });
  if (answer !== YUBIKEY_MESSAGES.lastPinTryAnswer) {
    throw new Error(YUBIKEY_MESSAGES.pinEntryAborted);
  }
}

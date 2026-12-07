import { painterFor } from '#src/terminal/painter.ts';
import { EMOJI } from '#src/terminal/style.constants.ts';
import { readMaskedInput } from '#src/terminal/tty-input.ts';
import { confirmPinTries } from '#src/features/common/pin-tries.ts';
import { COMMON_MESSAGES } from '#src/features/common/common.messages.ts';
import type { PromptIo, TextOutput } from '#src/terminal/terminal.types.ts';
import { PW1_MAX_LENGTH } from '#src/protocol/openpgp/openpgp.constants.ts';

/**
 * Shows the user PIN tries left (asking for `yes` on the last one), then reads the user PIN, masked.
 *
 * @param {number} triesLeft - User PIN tries the card reports.
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @returns {Promise<Buffer>} The PIN bytes; the caller must zero them.
 * @throws {Error} If the PIN is blocked, or the last try is not confirmed.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
export async function readSigningPin(triesLeft: number, io: PromptIo): Promise<Buffer> {
  await confirmPinTries(triesLeft, io);
  return await readMaskedInput(io.terminal, io.stderr, {
    prompt: COMMON_MESSAGES.pinPrompt,
    label: COMMON_MESSAGES.pinLabel,
    maxBytes: PW1_MAX_LENGTH,
  });
}

/**
 * Tells the user the card is waiting for a touch to approve the signature.
 *
 * @param {TextOutput} stderr - Where the request is printed.
 */
export function announceTouch(stderr: TextOutput): void {
  stderr.write(`${painterFor(stderr)(`${EMOJI.touch} ${COMMON_MESSAGES.touchRequest}`, 'prompt')}\n`);
}

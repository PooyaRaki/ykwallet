import { painterFor } from '#src/core/terminal/painter.ts';
import { EMOJI } from '#src/core/terminal/style.constants.ts';
import { confirmPinTries } from '#src/core/yubikey/pin-tries.ts';
import { readMaskedInput } from '#src/core/terminal/tty-input.ts';
import { PW1_MAX_LENGTH } from '#src/core/openpgp/openpgp.constants.ts';
import { YUBIKEY_MESSAGES } from '#src/core/yubikey/yubikey.messages.ts';
import type { PromptIo, TextOutput } from '#src/core/terminal/terminal.types.ts';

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
    prompt: YUBIKEY_MESSAGES.pinPrompt,
    label: YUBIKEY_MESSAGES.pinLabel,
    maxBytes: PW1_MAX_LENGTH,
  });
}

/**
 * Tells the user the card is waiting for a touch to approve the signature.
 *
 * @param {TextOutput} stderr - Where the request is printed.
 */
export function announceTouch(stderr: TextOutput): void {
  stderr.write(`${painterFor(stderr)(`${EMOJI.touch} ${YUBIKEY_MESSAGES.touchRequest}`, 'prompt')}\n`);
}

import { CARD_MESSAGES } from '#src/core/card/card.messages.ts';
import { readMaskedInput } from '#src/core/terminal/tty-input.ts';
import type { PromptIo } from '#src/core/terminal/terminal.types.ts';
import { PW3_MAX_LENGTH } from '#src/core/openpgp/openpgp.constants.ts';
import { EntryRefusedError } from '#src/core/terminal/entry-refused-error.ts';
import { isValidAdminPinLength } from '#src/core/openpgp/openpgp-validators.ts';

/**
 * Reads the admin PIN already on the card once and checks its length (nothing is sent to the card).
 *
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @returns {Promise<Buffer>} The admin PIN bytes; the caller must zero them. A refused PIN is zeroed already.
 * @throws {EntryRefusedError} If the PIN is not 8 to 127 bytes.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
export async function readAdminPin(io: PromptIo): Promise<Buffer> {
  const adminPin = await readMaskedInput(io.terminal, io.stderr, {
    prompt: CARD_MESSAGES.adminPinPrompt,
    label: CARD_MESSAGES.adminPinLabel,
    maxBytes: PW3_MAX_LENGTH,
  });
  if (!isValidAdminPinLength(adminPin.length)) {
    adminPin.fill(0);
    throw new EntryRefusedError(CARD_MESSAGES.adminPinLength);
  }
  return adminPin;
}

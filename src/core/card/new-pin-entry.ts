import { CARD_MESSAGES } from '#src/core/card/card.messages.ts';
import { NEW_PIN_RULES } from '#src/core/card/card.constants.ts';
import type { PromptIo } from '#src/core/terminal/terminal.types.ts';
import { readConfirmed } from '#src/core/terminal/confirmed-entry.ts';
import type { PinReference } from '#src/core/openpgp/openpgp.types.ts';
import { EntryRefusedError } from '#src/core/terminal/entry-refused-error.ts';

/**
 * Reads a new PIN twice and checks its length and that it is not the factory PIN.
 *
 * @param {PinReference} reference - Which PIN is being chosen.
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @returns {Promise<Buffer>} The new PIN bytes; the caller must zero them.
 * @throws {EntryRefusedError} If the entries differ, the length is out of range or the PIN is the factory default.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
export async function readNewPin(reference: PinReference, io: PromptIo): Promise<Buffer> {
  const { minLength, maxLength, defaultPin } = NEW_PIN_RULES[reference];
  const name = CARD_MESSAGES.pinName[reference];
  const factoryPin = Buffer.from(defaultPin);
  return await readConfirmed(
    io,
    {
      prompt: CARD_MESSAGES.newPinPrompt(name),
      repeatPrompt: CARD_MESSAGES.newPinRepeatPrompt(name),
      label: CARD_MESSAGES.newPinLabel(name),
      maxBytes: maxLength,
    },
    (entry) => {
      if (entry.length < minLength || entry.length > maxLength) {
        throw new EntryRefusedError(CARD_MESSAGES.newPinLength(name, minLength, maxLength));
      }
      if (entry.equals(factoryPin)) {
        throw new EntryRefusedError(CARD_MESSAGES.newPinIsFactory(name));
      }
    },
  );
}

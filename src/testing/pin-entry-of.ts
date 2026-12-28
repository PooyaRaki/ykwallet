import type { PinEntry } from '#src/core/card/card.types.ts';
import { CARD_MESSAGES } from '#src/core/card/card.messages.ts';
import { FAKE_PIN_TRIES } from '#src/testing/testing.constants.ts';

/**
 * Builds the PIN entry that unlocks a card with its user PIN from a way to read the PIN, for a card with all its tries left.
 *
 * @param {() => Promise<Buffer>} readPin - Reads the PIN.
 *
 * @returns {PinEntry} The entry; a wrong PIN shows nothing.
 */
export function pinEntryOf(readPin: () => Promise<Buffer>): PinEntry {
  return {
    reference: 'user',
    triesLeft: FAKE_PIN_TRIES,
    blockedMessage: CARD_MESSAGES.pinBlocked,
    readPin,
    onWrongPin: () => undefined,
  };
}

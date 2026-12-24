import { FAKE_PIN_TRIES } from '#src/testing/testing.constants.ts';
import type { FakeSetupCardState } from '#src/testing/testing.types.ts';

/**
 * Encodes the PW status bytes (DO C4) of the card.
 *
 * @param {FakeSetupCardState} state - The card's state.
 *
 * @returns {Buffer} 7 bytes: the PW1 validity, three maximum lengths, then the tries of PW1, the Resetting Code and PW3.
 */
export function pwStatusOf(state: FakeSetupCardState): Buffer {
  const codeTries = state.resettingCode === undefined ? 0 : FAKE_PIN_TRIES;
  return Buffer.from([state.pinValidity, 0x7f, 0x7f, 0x7f, state.userPinTries, codeTries, state.adminPinTries]);
}

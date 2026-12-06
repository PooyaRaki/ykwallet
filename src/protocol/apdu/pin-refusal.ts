import { ApduStatusError } from '#src/protocol/apdu/apdu-response.ts';
import { SW, PIN_BLOCKED_STATUS_WORD } from '#src/protocol/apdu/apdu.constants.ts';

/**
 * Tells a refused PIN apart from every other failure: the card answered `63Cx` (wrong PIN, x tries left) or `6983`
 * (the PIN is blocked).
 *
 * @param {unknown} error - What a VERIFY threw.
 *
 * @returns {boolean} `true` only for an {@link ApduStatusError} carrying one of those two status words.
 */
export function isPinRefusal(error: unknown): boolean {
  if (!(error instanceof ApduStatusError)) {
    return false;
  }
  const sw1 = error.statusWord >> 8;
  const sw2 = error.statusWord & 0xff;
  const isWrongPin = sw1 === SW.VERIFY_FAILED && (sw2 & SW.HIGH_NIBBLE) === SW.RETRY_COUNTER_TAG;
  return isWrongPin || error.statusWord === PIN_BLOCKED_STATUS_WORD;
}

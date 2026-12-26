import type { FakeCard } from '#src/testing/testing.types.ts';
import { VERIFY_81, VERIFY_82 } from '#src/testing/testing.constants.ts';

/**
 * The PIN checks a card received.
 *
 * @param {FakeCard} card - The card.
 *
 * @returns {string[]} The VERIFY headers, in order.
 */
export function verifiesOf(card: FakeCard): string[] {
  return card.headers.filter((header) => header === VERIFY_81 || header === VERIFY_82);
}

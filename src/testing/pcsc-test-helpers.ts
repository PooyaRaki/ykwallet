import { hexBytes } from '#src/testing/hex-bytes.ts';
import type { Transmit } from '#src/core/apdu/apdu.types.ts';
import type { FakeReader } from '#src/testing/fake-reader.ts';
import type { FakeContext } from '#src/testing/fake-context.ts';

/**
 * Probe used by the tests: sends SELECT and returns the reader's answer as hex.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 *
 * @returns {Promise<string>} The raw response, as lower-case hex.
 */
export async function select(transmit: Transmit): Promise<string> {
  return (await transmit(hexBytes('00 A4 04 00 06 D2 76 00 01 24 01'))).toString('hex');
}

/**
 * Waits for a number of milliseconds.
 *
 * @param {number} ms - How long to wait.
 */
export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Counts the waiting listeners still attached.
 *
 * @param {FakeContext} context - The PC/SC context.
 * @param {readonly FakeReader[]} readers - The readers it announced.
 *
 * @returns {number} The `reader`, `status` and `end` listeners left.
 */
export function remainingListeners(context: FakeContext, readers: readonly FakeReader[]): number {
  return readers.reduce(
    (count, reader) => count + reader.listenerCount('status') + reader.listenerCount('end'),
    context.listenerCount('reader'),
  );
}

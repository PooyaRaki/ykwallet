import { fakePcsc } from '#src/testing/sign-run.ts';
import { fakeReaderNames } from '#src/testing/faker.ts';
import { FakeReader } from '#src/testing/fake-reader.ts';
import { timing } from '#src/testing/testing.constants.ts';
import type { FakeCard } from '#src/testing/testing.types.ts';
import type { YubiKeyModule } from '#src/core/yubikey/yubikey.types.ts';
import { createYubiKeyModule } from '#src/core/yubikey/yubikey.module.ts';

/**
 * One reader per name: the cards first, then readers held by another program.
 *
 * @param {readonly string[]} names - The reader names.
 * @param {readonly FakeCard[]} cards - The cards, in the first readers.
 * @param {readonly string[]} busy - Why each of the other readers cannot be read.
 *
 * @returns {FakeReader[]} The readers.
 */
function readersOf(names: readonly string[], cards: readonly FakeCard[], busy: readonly string[]): FakeReader[] {
  return names.map((name, index) => {
    const card = cards[index];
    const connectError = new Error(busy[index - cards.length]);
    return new FakeReader(name, card === undefined ? { connectError } : { card });
  });
}

/**
 * The real YubiKey module over fake readers: discovery, selection, sessions and their allowlists are the real ones.
 *
 * @param {readonly FakeCard[]} cards - The connected cards, each in its own reader.
 * @param {readonly string[]} [busy] - The reasons of readers that could not be read (a card held by another program).
 * @param {readonly FakeCard[]} [swapped] - The cards in those readers once discovery is over; the same by default.
 *
 * @returns {YubiKeyModule} The module.
 */
export function fakeYubiKeys(
  cards: readonly FakeCard[],
  busy: readonly string[] = [],
  swapped: readonly FakeCard[] = cards,
): YubiKeyModule {
  const names = fakeReaderNames(cards.length + busy.length);
  const { factory } = fakePcsc(readersOf(names, cards, busy), readersOf(names, swapped, busy));
  return createYubiKeyModule({ createPcscContext: factory, timing });
}

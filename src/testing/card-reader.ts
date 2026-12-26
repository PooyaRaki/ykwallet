import { fakeCard } from '#src/testing/fake-card.ts';
import { fakeReaderName } from '#src/testing/faker.ts';
import { FakeReader } from '#src/testing/fake-reader.ts';
import type { FakeCardOptions } from '#src/testing/testing.types.ts';

/**
 * A reader with a set-up card in it, for a test that only needs one to be there.
 *
 * @param {FakeCardOptions} [options] - The card settings; a set-up card by default.
 *
 * @returns {FakeReader} The reader.
 */
export function cardReader(options: FakeCardOptions = {}): FakeReader {
  return new FakeReader(fakeReaderName(), { card: fakeCard(options) });
}

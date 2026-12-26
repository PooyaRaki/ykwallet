import { fakePcsc } from '#src/testing/fake-pcsc.ts';
import { fakeReaderName } from '#src/testing/faker.ts';
import { FakeReader } from '#src/testing/fake-reader.ts';
import { timing } from '#src/testing/testing.constants.ts';
import type { FakeCard } from '#src/testing/testing.types.ts';
import { openCardSession } from '#src/core/yubikey/card-session.ts';
import type { OpenCard, SameCardCheck, IdentifiedCard } from '#src/core/yubikey/yubikey.types.ts';

/**
 * Opens a real session to a fake card in a reader of its own.
 *
 * @param {FakeCard} card - The card.
 * @param {SameCardCheck<I>} identify - Reads who the card is, such as `readSlotIdentity`.
 *
 * @returns {Promise<OpenCard<I>>} The session, no PIN verified.
 */
export async function openFakeCard<I extends IdentifiedCard>(
  card: FakeCard,
  identify: SameCardCheck<I>,
): Promise<OpenCard<I>> {
  const reader = new FakeReader(fakeReaderName(), { card });
  return await openCardSession({ createPcscContext: fakePcsc([reader]).factory, timing }, reader.name, identify);
}

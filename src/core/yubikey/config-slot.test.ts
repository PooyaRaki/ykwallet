import { fakeCard } from '#src/testing/fake-card.ts';
import { expect, describe, test as it } from 'vitest';
import type { FakeCard } from '#src/testing/testing.types.ts';
import { openFakeCard } from '#src/testing/open-fake-card.ts';
import { configSlotOf } from '#src/core/yubikey/config-slot.ts';
import { unlockWithPin } from '#src/core/yubikey/pin-unlock.ts';
import { runPrompt, successOf } from '#src/testing/prompt-run.ts';
import { readSlotIdentity } from '#src/core/card/card-identity.ts';
import { fakePin, fakeConfigKeyRecord } from '#src/testing/faker.ts';
import type { ConfigKeySlot } from '#src/core/config/config.types.ts';

/**
 * Unlocks a card with one PIN entry and uses its configuration slot.
 *
 * @param {FakeCard} card - The card.
 * @param {(slot: ConfigKeySlot) => Promise<T>} work - What to do with the slot.
 * @param {readonly string[]} [answers] - What the person types after the PIN.
 *
 * @returns {Promise<T>} What `work` returned.
 */
async function withSlot<T>(
  card: FakeCard,
  work: (slot: ConfigKeySlot) => Promise<T>,
  answers: readonly string[] = [],
): Promise<T> {
  const session = await openFakeCard(card, readSlotIdentity);
  const run = await runPrompt([`${fakePin()}\r`, ...answers], async (io) => {
    await unlockWithPin(session, 'other', io);
    return await work(configSlotOf(session, io));
  });
  return successOf(run);
}

describe('configSlotOf', () => {
  it('names the card and reads what its DO 0103 holds', async () => {
    const record = fakeConfigKeyRecord();
    const card = fakeCard({ configKeyDo: record });

    expect(await withSlot(card, async (slot) => [slot.serial, await slot.read()])).toStrictEqual([card.serial, record]);
  });

  it('writes DO 0103', async () => {
    const record = fakeConfigKeyRecord();
    const card = fakeCard();

    await withSlot(card, (slot) => slot.write(record));

    expect(card.configKeyDo()).toStrictEqual(record);
  });

  it.each([
    ['y', true],
    ['', false],
    ['n', false],
  ])('confirmReplace and confirmStartOver answer %p as %s', async (answer, expected) => {
    expect(await withSlot(fakeCard(), (slot) => slot.confirmReplace(), [`${answer}\r`])).toBe(expected);
    expect(await withSlot(fakeCard(), (slot) => slot.confirmStartOver(), [`${answer}\r`])).toBe(expected);
  });
});

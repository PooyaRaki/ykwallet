import { faker } from '@faker-js/faker';
import { fakeCard } from '#src/testing/fake-card.ts';
import { expect, describe, test as it } from 'vitest';
import { fakeReaderNames } from '#src/testing/faker.ts';
import { FakeReader } from '#src/testing/fake-reader.ts';
import { FakeContext } from '#src/testing/fake-context.ts';
import type { CardInfo } from '#src/core/card/card.types.ts';
import { CARD_MESSAGES } from '#src/core/card/card.messages.ts';
import type { CardCheck } from '#src/core/yubikey/yubikey.types.ts';
import { discoverYubiKeys, discoverSetupCandidates } from '#src/core/yubikey/yubikey-discovery.ts';

const timing = { timeoutMs: 60, settleMs: 5 } as const;

/**
 * A card check that offers every card.
 *
 * @returns {undefined} Never a refusal.
 */
const acceptAll: CardCheck = (): undefined => undefined;

describe('discoverYubiKeys', () => {
  it('lists each YubiKey with serial, firmware and address, and the unusable ones with a reason', async () => {
    const context = new FakeContext();
    const [firstReader = '', busyReader = '', secondReader = ''] = fakeReaderNames(3);
    const first = fakeCard();
    const second = fakeCard({ firmware: '05 04 03' });
    const pending = discoverYubiKeys(() => context, timing, acceptAll);
    context.attach(new FakeReader(firstReader, { card: first }));
    context.attach(new FakeReader(busyReader, { connectError: new Error('Sharing violation') }));
    context.attach(new FakeReader(secondReader, { card: second }));
    expect(await pending).toStrictEqual([
      {
        available: true,
        readerName: firstReader,
        serial: first.serial,
        firmwareVersion: { major: 5, minor: 7, patch: 2 },
        address: first.address,
      },
      { available: false, readerName: busyReader, reason: 'Sharing violation' },
      {
        available: true,
        readerName: secondReader,
        serial: second.serial,
        firmwareVersion: { major: 5, minor: 4, patch: 3 },
        address: second.address,
      },
    ]);
    expect(first.headers).not.toContain('00200081');
    expect(first.headers).not.toContain('002A9E9A');
  });
});

describe('discoverYubiKeys card check', () => {
  it('lists a card the check refuses as unavailable and refused, with the reason, and passes it the card info', async () => {
    const context = new FakeContext();
    const [refusedReader = '', acceptedReader = ''] = fakeReaderNames(2);
    const refusedCard = fakeCard();
    const acceptedCard = fakeCard();
    const reason = faker.lorem.sentence();
    const checked: string[] = [];
    /**
     * Refuses the first card by serial, and records every serial it is shown.
     *
     * @param {CardInfo} info - The card info discovery read.
     *
     * @returns {string | undefined} The reason for the refused card, `undefined` for the other.
     */
    const check: CardCheck = (info: CardInfo): string | undefined => {
      checked.push(info.serial);
      return info.serial === refusedCard.serial ? reason : undefined;
    };
    const pending = discoverYubiKeys(() => context, timing, check);
    context.attach(new FakeReader(refusedReader, { card: refusedCard }));
    context.attach(new FakeReader(acceptedReader, { card: acceptedCard }));
    expect(await pending).toMatchObject([
      { available: false, readerName: refusedReader, reason, refused: true },
      { available: true, readerName: acceptedReader, address: acceptedCard.address },
    ]);
    expect(new Set(checked)).toStrictEqual(new Set([refusedCard.serial, acceptedCard.serial]));
  });
});

describe('empty cards in discovery', () => {
  it('discoverYubiKeys lists an empty card as unavailable, and a key without a fingerprint with its address', async () => {
    const context = new FakeContext();
    const [emptyReader = '', keyedReader = ''] = fakeReaderNames(2);
    const empty = fakeCard({ emptySlot: true });
    const keyed = fakeCard({ fingerprint: Buffer.alloc(20) });
    const pending = discoverYubiKeys(() => context, timing, acceptAll);
    context.attach(new FakeReader(emptyReader, { card: empty }));
    context.attach(new FakeReader(keyedReader, { card: keyed }));
    expect(await pending).toMatchObject([
      { available: false, readerName: emptyReader, reason: CARD_MESSAGES.emptySlot },
      { available: true, readerName: keyedReader, address: keyed.address },
    ]);
  });

  it('discoverSetupCandidates lists an empty card with no address, and keyed cards with their address', async () => {
    const context = new FakeContext();
    const [emptyReader = '', busyReader = '', keyedReader = '', unprintedReader = ''] = fakeReaderNames(4);
    const empty = fakeCard({ emptySlot: true });
    const keyed = fakeCard();
    const unprinted = fakeCard({ fingerprint: Buffer.alloc(20) });
    const pending = discoverSetupCandidates(() => context, timing);
    context.attach(new FakeReader(emptyReader, { card: empty }));
    context.attach(new FakeReader(busyReader, { connectError: new Error('Sharing violation') }));
    context.attach(new FakeReader(keyedReader, { card: keyed }));
    context.attach(new FakeReader(unprintedReader, { card: unprinted }));
    expect(await pending).toMatchObject([
      { available: true, readerName: emptyReader, serial: empty.serial, address: undefined },
      { available: false, readerName: busyReader, reason: 'Sharing violation' },
      { available: true, readerName: keyedReader, serial: keyed.serial, address: keyed.address },
      { available: true, readerName: unprintedReader, serial: unprinted.serial, address: unprinted.address },
    ]);
  });
});

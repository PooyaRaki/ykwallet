import { faker } from '@faker-js/faker';
import { fakeCard } from '#src/testing/fake-card.ts';
import { expect, describe, test as it } from 'vitest';
import { FakeReader } from '#src/testing/fake-reader.ts';
import { FakeContext } from '#src/testing/fake-context.ts';
import type { CardInfo } from '#src/core/card/card.types.ts';
import { CARD_MESSAGES } from '#src/core/card/card.messages.ts';
import type { CardCheck } from '#src/core/yubikey/yubikey.types.ts';
import { p2wpkhAddress } from '#src/core/crypto/bitcoin-address.ts';
import { bitcoinPolicyRefusal } from '#src/core/card/card-policy.ts';
import { BITCOIN_NETWORK } from '#src/shared/bitcoin/bitcoin.constants.ts';
import { fakeReaderNames, fakeBitcoinNetwork } from '#src/testing/faker.ts';
import { discoverYubiKeys, discoverBitcoinKeys, discoverSetupCandidates } from '#src/core/yubikey/yubikey-discovery.ts';

const timing = { timeoutMs: 60, settleMs: 5 } as const;

/** Start of every mainnet native SegWit (P2WPKH) address. */
const MAINNET_P2WPKH = /^bc1q/u;

/**
 * A card check that offers every card.
 *
 * @returns {undefined} Never a refusal.
 */
const acceptAll: CardCheck = (): undefined => undefined;

/**
 * Runs a discovery over a fake context, attaching the readers once it has started.
 *
 * @param {(createContext: () => FakeContext) => Promise<T>} discover - The discovery to run.
 * @param {readonly FakeReader[]} readers - The readers to attach, in order.
 *
 * @returns {Promise<T>} What the discovery found.
 */
async function discoverWith<T>(
  discover: (createContext: () => FakeContext) => Promise<T>,
  readers: readonly FakeReader[],
): Promise<T> {
  const context = new FakeContext();
  const pending = discover(() => context);
  for (const reader of readers) {
    context.attach(reader);
  }
  return await pending;
}

describe('discoverYubiKeys', () => {
  it('lists each YubiKey with serial, firmware and address, and the unusable ones with a reason', async () => {
    const [firstReader = '', busyReader = '', secondReader = ''] = fakeReaderNames(3);
    const first = fakeCard();
    const second = fakeCard({ firmware: '05 04 03' });
    const found = await discoverWith(
      (createContext) => discoverYubiKeys(createContext, timing, acceptAll),
      [
        new FakeReader(firstReader, { card: first }),
        new FakeReader(busyReader, { connectError: new Error('Sharing violation') }),
        new FakeReader(secondReader, { card: second }),
      ],
    );
    expect(found).toStrictEqual([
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
    const found = await discoverWith(
      (createContext) => discoverYubiKeys(createContext, timing, check),
      [new FakeReader(refusedReader, { card: refusedCard }), new FakeReader(acceptedReader, { card: acceptedCard })],
    );
    expect(found).toMatchObject([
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
    const [emptyReader = '', busyReader = '', keyedReader = '', unprintedReader = ''] = fakeReaderNames(4);
    const empty = fakeCard({ emptySlot: true });
    const keyed = fakeCard();
    const unprinted = fakeCard({ fingerprint: Buffer.alloc(20) });
    const found = await discoverWith(
      (createContext) => discoverSetupCandidates(createContext, timing),
      [
        new FakeReader(emptyReader, { card: empty }),
        new FakeReader(busyReader, { connectError: new Error('Sharing violation') }),
        new FakeReader(keyedReader, { card: keyed }),
        new FakeReader(unprintedReader, { card: unprinted }),
      ],
    );
    expect(found).toMatchObject([
      { available: true, readerName: emptyReader, serial: empty.serial, address: undefined },
      { available: false, readerName: busyReader, reason: 'Sharing violation' },
      { available: true, readerName: keyedReader, serial: keyed.serial, address: keyed.address },
      { available: true, readerName: unprintedReader, serial: unprinted.serial, address: unprinted.address },
    ]);
  });
});

describe('discoverBitcoinKeys', () => {
  it('lists a bitcoin key with its bc1q address', async () => {
    const [reader = ''] = fakeReaderNames(1);
    const card = fakeCard();
    const found = await discoverWith(
      (createContext) => discoverBitcoinKeys(createContext, timing, acceptAll, BITCOIN_NETWORK.MAINNET),
      [new FakeReader(reader, { card })],
    );
    expect(found).toStrictEqual([
      {
        available: true,
        readerName: reader,
        serial: card.serial,
        firmwareVersion: { major: 5, minor: 7, patch: 2 },
        address: p2wpkhAddress(card.bitcoinPublicKey, BITCOIN_NETWORK.MAINNET),
        publicKey: card.bitcoinPublicKey,
      },
    ]);
    expect(found[0]).toHaveProperty('address', expect.stringMatching(MAINNET_P2WPKH));
    expect(card.headers).not.toContain('00200082');
    expect(card.headers).not.toContain('00880000');
  });

  it('marks a card without a bitcoin key unavailable', async () => {
    const [reader = ''] = fakeReaderNames(1);
    const found = await discoverWith(
      (createContext) => discoverBitcoinKeys(createContext, timing, acceptAll, fakeBitcoinNetwork()),
      [new FakeReader(reader, { card: fakeCard({ emptyAuthSlot: true }) })],
    );
    expect(found).toStrictEqual([{ available: false, readerName: reader, reason: CARD_MESSAGES.emptyBitcoinSlot }]);
  });

  it('refuses a card whose authentication touch is off', async () => {
    const [reader = ''] = fakeReaderNames(1);
    const found = await discoverWith(
      (createContext) =>
        discoverBitcoinKeys(
          createContext,
          timing,
          (info: CardInfo) => bitcoinPolicyRefusal(info, 'refuse'),
          fakeBitcoinNetwork(),
        ),
      [new FakeReader(reader, { card: fakeCard({ authUif: '00 20' }) })],
    );
    expect(found).toMatchObject([{ available: false, readerName: reader, refused: true }]);
    expect(found[0]).toHaveProperty('reason', expect.stringContaining(CARD_MESSAGES.authenticationTouchPolicy('off')));
  });
});

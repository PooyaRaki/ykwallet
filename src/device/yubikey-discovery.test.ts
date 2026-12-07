import { faker } from '@faker-js/faker';
import { fakeCard } from '#src/testing/fake-card.ts';
import { expect, describe, test as it } from 'vitest';
import { fakeReaderNames } from '#src/testing/faker.ts';
import { FakeReader } from '#src/testing/fake-reader.ts';
import { FakeContext } from '#src/testing/fake-context.ts';
import { YUBIKEY_MESSAGES } from '#src/device/yubikey.messages.ts';
import type { CardInfo, CardCheck } from '#src/device/yubikey.types.ts';
import {
  readKeyIdentity,
  discoverYubiKeys,
  readSlotIdentity,
  discoverSetupCandidates,
} from '#src/device/yubikey-discovery.ts';

const timing = { timeoutMs: 60, settleMs: 5 } as const;

/**
 * A card check that offers every card.
 *
 * @returns {undefined} Never a refusal.
 */
const acceptAll: CardCheck = (): undefined => undefined;

describe('readKeyIdentity', () => {
  it('selects OpenPGP, reads the card info and then the signature key, read-only', async () => {
    const card = fakeCard();
    const identity = await readKeyIdentity(card.transmit);
    expect(identity.address).toBe(card.address);
    expect(identity.info.serial).toBe(card.serial);
    expect(identity.info.firmwareVersion).toEqual({ major: 5, minor: 7, patch: 2 });
    expect(card.headers).toEqual([
      '00A40400',
      '00CA004F',
      '00F10000',
      '00CA00D6',
      '00CA00C4',
      '00CA00F9',
      '00CA006E',
      '00478100',
    ]);
  });
});

describe('readKeyIdentity with an empty signature slot', () => {
  it('refuses a card whose fingerprint is all zero and whose public key cannot be read (6A88)', async () => {
    const card = fakeCard({ emptySlot: true });
    await expect(readKeyIdentity(card.transmit)).rejects.toThrow(YUBIKEY_MESSAGES.emptySlot);
  });

  it('accepts a key imported without a fingerprint: an all-zero fingerprint with a readable public key', async () => {
    const card = fakeCard({ fingerprint: Buffer.alloc(20) });
    expect(await readKeyIdentity(card.transmit)).toMatchObject({ address: card.address });
  });
});

describe('readSlotIdentity', () => {
  it('returns the address of a card with a key', async () => {
    const card = fakeCard();
    expect(await readSlotIdentity(card.transmit)).toMatchObject({ address: card.address });
  });

  it('returns an undefined address for an all-zero fingerprint and a public key read refused with 6A88', async () => {
    const card = fakeCard({ emptySlot: true });
    const identity = await readSlotIdentity(card.transmit);
    expect(identity.address).toBeUndefined();
    expect(identity.info.serial).toBe(card.serial);
  });

  it('returns the address of a key whose fingerprint is all zero', async () => {
    const card = fakeCard({ fingerprint: Buffer.alloc(20) });
    expect(await readSlotIdentity(card.transmit)).toMatchObject({ address: card.address });
  });

  it('fails when a fingerprint is set but the public key cannot be read', async () => {
    const empty = fakeCard({ emptySlot: true });
    const card = fakeCard();
    /**
     * Answers like `card`, but refuses READ PUBLIC KEY as `empty` does.
     *
     * @param {Buffer} apdu - The command APDU.
     *
     * @returns {Promise<Buffer>} The response.
     */
    const transmit = (apdu: Buffer): Promise<Buffer> =>
      apdu.subarray(0, 4).toString('hex').toUpperCase() === '00478100' ? empty.transmit(apdu) : card.transmit(apdu);
    await expect(readSlotIdentity(transmit)).rejects.toThrow('6A88');
  });
});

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
    expect(await pending).toEqual([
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
    expect(new Set(checked)).toEqual(new Set([refusedCard.serial, acceptedCard.serial]));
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
      { available: false, readerName: emptyReader, reason: YUBIKEY_MESSAGES.emptySlot },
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

import { describe, expect, test as it } from 'bun:test';
import { fakeCard } from '#src/testing/fake-card.ts';
import { FakeReader } from '#src/testing/fake-reader.ts';
import { FakeContext } from '#src/testing/fake-context.ts';
import { fakeReaderName, fakeReaderNames } from '#src/testing/faker.ts';
import { EMPTY_SLOT_MESSAGE } from '#src/yubikey/yubikey.constants.ts';
import {
  discoverSetupCandidates,
  discoverYubiKeys,
  readKeyIdentity,
  readSlotIdentity,
} from '#src/yubikey/yubikey.discovery.ts';

const timing = { timeoutMs: 60, settleMs: 5 } as const;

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
  it('refuses the card without reading the public key', async () => {
    const card = fakeCard({ fingerprint: Buffer.alloc(20) });
    await expect(readKeyIdentity(card.transmit)).rejects.toThrow(EMPTY_SLOT_MESSAGE);
    expect(card.headers).not.toContain('00478100');
  });
});

describe('readSlotIdentity', () => {
  it('returns the address of a card with a key', async () => {
    const card = fakeCard();
    expect(await readSlotIdentity(card.transmit)).toMatchObject({ address: card.address });
  });

  it('returns an undefined address for an all-zero fingerprint, without reading the public key', async () => {
    const card = fakeCard({ fingerprint: Buffer.alloc(20) });
    const identity = await readSlotIdentity(card.transmit);
    expect(identity.address).toBeUndefined();
    expect(identity.info.serial).toBe(card.serial);
    expect(card.headers).not.toContain('00478100');
  });
});

describe('discoverYubiKeys', () => {
  it('lists each YubiKey with serial, firmware and address, and the unusable ones with a reason', async () => {
    const context = new FakeContext();
    const [firstReader = '', busyReader = '', secondReader = ''] = fakeReaderNames(3);
    const first = fakeCard();
    const second = fakeCard({ firmware: '05 04 03' });
    const pending = discoverYubiKeys(() => context, timing);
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

describe('empty cards in discovery', () => {
  it('discoverYubiKeys lists an empty card as unavailable and never reads its public key', async () => {
    const context = new FakeContext();
    const readerName = fakeReaderName();
    const empty = fakeCard({ fingerprint: Buffer.alloc(20) });
    const pending = discoverYubiKeys(() => context, timing);
    context.attach(new FakeReader(readerName, { card: empty }));
    expect(await pending).toEqual([{ available: false, readerName, reason: EMPTY_SLOT_MESSAGE }]);
    expect(empty.headers).not.toContain('00478100');
  });

  it('discoverSetupCandidates lists an empty card as available with no address, and a keyed card with its address', async () => {
    const context = new FakeContext();
    const [emptyReader = '', busyReader = '', keyedReader = ''] = fakeReaderNames(3);
    const empty = fakeCard({ fingerprint: Buffer.alloc(20) });
    const keyed = fakeCard();
    const pending = discoverSetupCandidates(() => context, timing);
    context.attach(new FakeReader(emptyReader, { card: empty }));
    context.attach(new FakeReader(busyReader, { connectError: new Error('Sharing violation') }));
    context.attach(new FakeReader(keyedReader, { card: keyed }));
    expect(await pending).toMatchObject([
      { available: true, readerName: emptyReader, serial: empty.serial, address: undefined },
      { available: false, readerName: busyReader, reason: 'Sharing violation' },
      { available: true, readerName: keyedReader, serial: keyed.serial, address: keyed.address },
    ]);
  });
});

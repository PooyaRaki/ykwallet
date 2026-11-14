import { describe, expect, test as it } from 'bun:test';
import { fakeCard } from '#src/testing/fake-card.ts';
import { FakeReader } from '#src/testing/fake-reader.ts';
import { FakeContext } from '#src/testing/fake-context.ts';
import { fakeReaderNames } from '#src/testing/faker.ts';
import { discoverYubiKeys, readKeyIdentity } from '#src/yubikey/yubikey.discovery.ts';

const timing = { timeoutMs: 60, settleMs: 5 } as const;

describe('readKeyIdentity', () => {
  it('selects OpenPGP, reads the card info and then the signature key, read-only', async () => {
    const card = fakeCard();
    const identity = await readKeyIdentity(card.transmit);
    expect(identity.address).toBe(card.address);
    expect(identity.info.serial).toBe(card.serial);
    expect(identity.info.firmwareVersion).toEqual({ major: 5, minor: 7, patch: 2 });
    expect(card.headers).toEqual(['00A40400', '00CA004F', '00F10000', '00CA00D6', '00CA00C4', '00CA00F9', '00478100']);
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

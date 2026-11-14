import { describe, expect, test as it } from 'bun:test';
import { fakeCard } from '../testing/fake-card.ts';
import { FakeReader } from '../testing/fake-reader.ts';
import { FakeContext } from '../testing/fake-context.ts';
import { discoverYubiKeys, readKeyIdentity } from './yubikey.discovery.ts';

const timing = { timeoutMs: 60, settleMs: 5 } as const;

describe('readKeyIdentity', () => {
  it('selects OpenPGP, reads the card info and then the signature key, read-only', async () => {
    const card = fakeCard();
    const identity = await readKeyIdentity(card.transmit);
    expect(identity.address).toBe(card.address);
    expect(identity.info.serial).toBe('1A2B3C4D');
    expect(identity.info.firmwareVersion).toEqual({ major: 5, minor: 7, patch: 2 });
    expect(card.headers).toEqual(['00A40400', '00CA004F', '00F10000', '00CA00D6', '00CA00C4', '00CA00F9', '00478100']);
  });
});

describe('discoverYubiKeys', () => {
  it('lists each YubiKey with serial, firmware and address, and the unusable ones with a reason', async () => {
    const context = new FakeContext();
    const first = fakeCard({ serial: '00000001' });
    const second = fakeCard({ serial: '00000002', keyByte: 0x22, firmware: '05 04 03' });
    const pending = discoverYubiKeys(() => context, timing);
    context.attach(new FakeReader('Yubico YubiKey 0', { card: first }));
    context.attach(new FakeReader('Yubico YubiKey 1', { connectError: new Error('Sharing violation') }));
    context.attach(new FakeReader('Yubico YubiKey 2', { card: second }));
    expect(await pending).toEqual([
      {
        available: true,
        readerName: 'Yubico YubiKey 0',
        serial: '00000001',
        firmwareVersion: { major: 5, minor: 7, patch: 2 },
        address: first.address,
      },
      { available: false, readerName: 'Yubico YubiKey 1', reason: 'Sharing violation' },
      {
        available: true,
        readerName: 'Yubico YubiKey 2',
        serial: '00000002',
        firmwareVersion: { major: 5, minor: 4, patch: 3 },
        address: second.address,
      },
    ]);
    expect(first.headers).not.toContain('00200081');
    expect(first.headers).not.toContain('002A9E9A');
  });
});

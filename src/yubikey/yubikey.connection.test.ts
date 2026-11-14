import { describe, expect, test as it } from 'bun:test';
import type { Transmit } from '../types/apdu.types.ts';
import { fakeCard, hex } from '../testing/fake-card.ts';
import { CODE_POINT as CP, char, escaped } from '../testing/unicode.ts';
import { FakeReader } from '../testing/fake-reader.ts';
import { FakeContext } from '../testing/fake-context.ts';
import { openYubiKeySession, probeYubiKeyReaders } from './yubikey.connection.ts';

const timing = { timeoutMs: 60, settleMs: 10 } as const;
const readerA = 'Yubico YubiKey OTP+FIDO+CCID 00 00';
const readerB = 'Yubico YubiKey OTP+FIDO+CCID 01 00';

/**
 * Probe used by the tests: sends SELECT and returns the reader's answer as hex.
 *
 * @param transmit - Card transport.
 * @returns The response, as hex.
 */
async function select(transmit: Transmit): Promise<string> {
  return (await transmit(hex('00 A4 04 00 06 D2 76 00 01 24 01'))).toString('hex');
}

/**
 * Waits for a number of milliseconds.
 *
 * @param ms - Delay.
 * @returns A promise resolved after the delay.
 */
function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Counts the waiting listeners still attached.
 *
 * @param context - Fake context.
 * @param readers - Fake readers.
 * @returns The number of `reader`, `status` and `end` listeners left.
 */
function remainingListeners(context: FakeContext, readers: readonly FakeReader[]): number {
  return readers.reduce(
    (count, reader) => count + reader.listenerCount('status') + reader.listenerCount('end'),
    context.listenerCount('reader'),
  );
}

describe('probeYubiKeyReaders', () => {
  it('probes every YubiKey reader with a card, exclusively, resetting the card after each', async () => {
    const context = new FakeContext();
    const first = new FakeReader(readerB, { card: fakeCard() });
    const second = new FakeReader(readerA, { card: fakeCard() });
    const other = new FakeReader('ACS ACR122U', { card: fakeCard() });
    const result = probeYubiKeyReaders(() => context, select, timing);
    context.attach(other);
    context.attach(first);
    await delay(2);
    context.attach(second);
    expect(await result).toEqual([
      { readerName: readerA, available: true, value: '9000' },
      { readerName: readerB, available: true, value: '9000' },
    ]);
    for (const reader of [first, second]) {
      expect(reader.shareModes).toEqual([reader.SCARD_SHARE_EXCLUSIVE]);
      expect(reader.dispositions).toEqual([reader.SCARD_RESET_CARD]);
    }
    expect(other.shareModes).toEqual([]);
    expect(context.closeCount).toBe(1);
    expect(remainingListeners(context, [first, second])).toBe(0);
  });

  it('ignores readers that show up after the settle delay', async () => {
    const context = new FakeContext();
    const result = probeYubiKeyReaders(() => context, select, timing);
    context.attach(new FakeReader(readerA, { card: fakeCard() }));
    await delay(30);
    const late = new FakeReader(readerB, { card: fakeCard() });
    context.attach(late);
    expect((await result).map((entry) => entry.readerName)).toEqual([readerA]);
    expect(late.shareModes).toEqual([]);
  });

  it('includes a card inserted after the reader appeared, and drops one removed before the settle delay', async () => {
    const context = new FakeContext();
    const inserted = new FakeReader(readerA, { card: fakeCard() });
    const removed = new FakeReader(readerB, { card: fakeCard() });
    const result = probeYubiKeyReaders(() => context, select, timing);
    context.attach(inserted, false);
    context.attach(removed);
    inserted.setCardPresent(true);
    removed.setCardPresent(false);
    expect((await result).map((entry) => entry.readerName)).toEqual([readerA]);
  });

  it('drops a reader that is unplugged before the settle delay', async () => {
    const context = new FakeContext();
    const unplugged = new FakeReader(readerB, { card: fakeCard() });
    const result = probeYubiKeyReaders(() => context, select, timing);
    context.attach(new FakeReader(readerA, { card: fakeCard() }));
    context.attach(unplugged);
    unplugged.emit('end');
    expect((await result).map((entry) => entry.readerName)).toEqual([readerA]);
  });
});

describe('probeYubiKeyReaders failures', () => {
  it('reports a reader it cannot connect to (e.g. held by scdaemon) as unavailable', async () => {
    const context = new FakeContext();
    const busy = new FakeReader(readerA, { connectError: new Error('SCardConnect error: Sharing violation.') });
    const result = probeYubiKeyReaders(() => context, select, timing);
    context.attach(busy);
    context.attach(new FakeReader(readerB, { card: fakeCard() }));
    expect(await result).toEqual([
      { readerName: readerA, available: false, reason: 'SCardConnect error: Sharing violation.' },
      { readerName: readerB, available: true, value: '9000' },
    ]);
    expect(busy.dispositions).toEqual([]);
  });

  it('reports a failing probe as unavailable and still resets the card', async () => {
    const context = new FakeContext();
    const reader = new FakeReader(readerA, { card: fakeCard() });
    const result = probeYubiKeyReaders(
      () => context,
      () => Promise.reject(new Error('Card is not a YubiKey\nsecond line')),
      timing,
    );
    context.attach(reader);
    expect(await result).toEqual([{ readerName: readerA, available: false, reason: 'Card is not a YubiKey' }]);
    expect(reader.dispositions).toEqual([reader.SCARD_RESET_CARD]);
  });

  it('reports a failed disconnect as unavailable', async () => {
    const context = new FakeContext();
    const result = probeYubiKeyReaders(() => context, select, timing);
    context.attach(new FakeReader(readerA, { card: fakeCard(), disconnectError: new Error('reset failed') }));
    expect(await result).toEqual([{ readerName: readerA, available: false, reason: 'reset failed' }]);
  });

  it('describes non-Error failures', async () => {
    const context = new FakeContext();
    const result = probeYubiKeyReaders(
      () => context,
      () => Promise.reject('boom'),
      timing,
    );
    context.attach(new FakeReader(readerA, { card: fakeCard() }));
    expect(await result).toEqual([{ readerName: readerA, available: false, reason: 'boom' }]);
  });
});

describe('probeYubiKeyReaders display safety', () => {
  it('makes the failure reason printable', async () => {
    const context = new FakeContext();
    const result = probeYubiKeyReaders(
      () => context,
      () => Promise.reject(new Error(`bad${char(CP.ESC)}[31m card${char(CP.RIGHT_TO_LEFT_OVERRIDE)}\rrest`)),
      timing,
    );
    context.attach(new FakeReader(readerA, { card: fakeCard() }));
    expect(await result).toEqual([
      {
        readerName: readerA,
        available: false,
        reason: `bad${escaped(CP.ESC)}[31m card${escaped(CP.RIGHT_TO_LEFT_OVERRIDE)}${escaped(CP.CR)}rest`,
      },
    ]);
  });
});

describe('probeYubiKeyReaders waiting failures', () => {
  it('times out when no YubiKey with a card shows up, and releases the context', async () => {
    const context = new FakeContext();
    const empty = new FakeReader(readerA);
    const result = probeYubiKeyReaders(() => context, select, timing);
    context.attach(empty, false);
    await expect(result).rejects.toThrow('No YubiKey found. Run: gpgconf --kill scdaemon');
    expect(context.closeCount).toBe(1);
    expect(remainingListeners(context, [empty])).toBe(0);
  });

  it('fails on a PC/SC error while waiting, and ignores errors after it finished', async () => {
    const context = new FakeContext();
    const result = probeYubiKeyReaders(() => context, select, timing);
    context.emit('error', new Error('SCardEstablishContext failed'));
    await expect(result).rejects.toThrow('SCardEstablishContext failed');
    expect(context.closeCount).toBe(1);
    expect(() => context.emit('error', new Error('later'))).not.toThrow();
  });

  it('ignores errors on readers it does not watch, before and after it finished', async () => {
    const context = new FakeContext();
    const other = new FakeReader('ACS ACR122U', { card: fakeCard() });
    const result = probeYubiKeyReaders(() => context, select, timing);
    context.attach(other);
    expect(() => other.emit('error', new Error('SCardGetStatusChange failed'))).not.toThrow();
    context.attach(new FakeReader(readerA, { card: fakeCard() }));
    expect(await result).toEqual([{ readerName: readerA, available: true, value: '9000' }]);
    expect(() => other.emit('error', new Error('later'))).not.toThrow();
  });

  it('fails on a reader error while waiting, and ignores reader errors after it finished', async () => {
    const context = new FakeContext();
    const reader = new FakeReader(readerA);
    const result = probeYubiKeyReaders(() => context, select, timing);
    context.attach(reader, false);
    reader.emit('error', new Error('SCardGetStatusChange failed'));
    await expect(result).rejects.toThrow('SCardGetStatusChange failed');
    expect(() => reader.emit('error', new Error('later'))).not.toThrow();
  });
});

describe('openYubiKeySession', () => {
  it('connects exclusively to the named reader only', async () => {
    const context = new FakeContext();
    const other = new FakeReader(readerA, { card: fakeCard() });
    const chosen = new FakeReader(readerB, { card: fakeCard() });
    const pending = openYubiKeySession(() => context, readerB, timing);
    context.attach(other);
    context.attach(chosen);
    const session = await pending;
    expect(session.readerName).toBe(readerB);
    expect(await select(session.transmit)).toBe('9000');
    expect(chosen.shareModes).toEqual([chosen.SCARD_SHARE_EXCLUSIVE]);
    expect(other.shareModes).toEqual([]);
    expect(remainingListeners(context, [other, chosen])).toBe(0);
    expect(context.closeCount).toBe(0);
    expect(() => other.emit('error', new Error('SCardGetStatusChange failed'))).not.toThrow();

    await Promise.all([session.close(), session.close()]);
    await session.close();
    expect(chosen.dispositions).toEqual([chosen.SCARD_RESET_CARD]);
    expect(context.closeCount).toBe(1);
  });

  it('propagates transmit errors', async () => {
    const context = new FakeContext();
    const pending = openYubiKeySession(() => context, readerA, timing);
    context.attach(new FakeReader(readerA));
    const session = await pending;
    await expect(session.transmit(hex('00 A4 04 00'))).rejects.toThrow('Card Reader not connected');
    await session.close();
  });

  it('propagates errors from the card', async () => {
    const context = new FakeContext();
    const pending = openYubiKeySession(() => context, readerA, timing);
    context.attach(new FakeReader(readerA, { card: fakeCard() }));
    const session = await pending;
    await expect(session.transmit(hex('00 DA 00 00'))).rejects.toThrow('unexpected 00DA0000');
    await session.close();
  });
});

describe('openYubiKeySession failures', () => {
  it('releases the context and rejects when the disconnect fails', async () => {
    const context = new FakeContext();
    const pending = openYubiKeySession(() => context, readerA, timing);
    context.attach(new FakeReader(readerA, { card: fakeCard(), disconnectError: new Error('reset failed') }));
    const session = await pending;
    await expect(session.close()).rejects.toThrow('reset failed');
    expect(context.closeCount).toBe(1);
  });

  it('releases the context when the connect fails', async () => {
    const context = new FakeContext();
    const pending = openYubiKeySession(() => context, readerA, timing);
    context.attach(new FakeReader(readerA, { connectError: new Error('Sharing violation') }));
    await expect(pending).rejects.toThrow('Sharing violation');
    expect(context.closeCount).toBe(1);
  });

  it('fails when the card is removed while connecting', async () => {
    const context = new FakeContext();
    const reader = new FakeReader(readerA, { card: fakeCard() });
    const pending = openYubiKeySession(() => context, readerA, timing);
    context.attach(reader);
    reader.setCardPresent(false);
    await expect(pending).rejects.toThrow(`The YubiKey in reader "${readerA}" is no longer connected`);
    expect(reader.shareModes).toEqual([]);
    expect(context.closeCount).toBe(1);
  });

  it('times out when the chosen reader is gone', async () => {
    const context = new FakeContext();
    const pending = openYubiKeySession(() => context, readerB, timing);
    context.attach(new FakeReader(readerA, { card: fakeCard() }));
    await expect(pending).rejects.toThrow(`The YubiKey in reader "${readerB}" is no longer connected`);
    expect(context.closeCount).toBe(1);
  });
});

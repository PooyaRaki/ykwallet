import { fakeCard } from '#src/testing/fake-card.ts';
import { expect, describe, test as it } from 'vitest';
import { char, escaped } from '#src/testing/unicode.ts';
import { fakeReaderNames } from '#src/testing/faker.ts';
import { FakeReader } from '#src/testing/fake-reader.ts';
import { FakeContext } from '#src/testing/fake-context.ts';
import { CODE_POINT as CP } from '#src/testing/testing.constants.ts';
import type { ReaderProbeResult } from '#src/core/yubikey/yubikey.types.ts';
import { probeYubiKeyReaders } from '#src/core/yubikey/yubikey-discovery.ts';
import { delay, select, remainingListeners } from '#src/testing/pcsc-test-helpers.ts';

const timing = { timeoutMs: 60, settleMs: 10 } as const;
/** Two YubiKey reader names; readerA sorts before readerB. */
const [readerA = '', readerB = ''] = fakeReaderNames(2);

/**
 * Probes while two YubiKey readers with a card and one other reader come in, the second YubiKey a moment later.
 *
 * @returns {Promise<{ context: FakeContext; yubiKeys: FakeReader[]; other: FakeReader; result: ReaderProbeResult<string>[] }>}
 * The context, the YubiKey readers in the order they came in, the other reader, and what the probe found.
 */
async function probeArrivingReaders(): Promise<{
  context: FakeContext;
  yubiKeys: FakeReader[];
  other: FakeReader;
  result: ReaderProbeResult<string>[];
}> {
  const context = new FakeContext();
  const first = new FakeReader(readerB, { card: fakeCard() });
  const second = new FakeReader(readerA, { card: fakeCard() });
  const other = new FakeReader('ACS ACR122U', { card: fakeCard() });
  const result = probeYubiKeyReaders(() => context, select, timing);
  context.attach(other);
  context.attach(first);
  await delay(2);
  context.attach(second);
  return { context, yubiKeys: [first, second], other, result: await result };
}

describe('probeYubiKeyReaders', () => {
  it('probes every YubiKey reader with a card, exclusively, resetting the card after each', async () => {
    const { context, yubiKeys, other, result } = await probeArrivingReaders();
    expect(result).toStrictEqual([
      { readerName: readerA, available: true, value: '9000' },
      { readerName: readerB, available: true, value: '9000' },
    ]);
    expect(yubiKeys.map((reader) => [reader.connectCount, reader.disconnectCount])).toStrictEqual([
      [1, 1],
      [1, 1],
    ]);
    expect(other.connectCount).toBe(0);
    expect(context.closeCount).toBe(1);
    expect(remainingListeners(context, yubiKeys)).toBe(0);
  });

  it('ignores readers that show up after the settle delay', async () => {
    const context = new FakeContext();
    const result = probeYubiKeyReaders(() => context, select, timing);
    context.attach(new FakeReader(readerA, { card: fakeCard() }));
    await delay(30);
    const late = new FakeReader(readerB, { card: fakeCard() });
    context.attach(late);
    expect((await result).map((entry) => entry.readerName)).toStrictEqual([readerA]);
    expect(late.connectCount).toBe(0);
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
    expect((await result).map((entry) => entry.readerName)).toStrictEqual([readerA]);
  });

  it('drops a reader that is unplugged before the settle delay', async () => {
    const context = new FakeContext();
    const unplugged = new FakeReader(readerB, { card: fakeCard() });
    const result = probeYubiKeyReaders(() => context, select, timing);
    context.attach(new FakeReader(readerA, { card: fakeCard() }));
    context.attach(unplugged);
    unplugged.emit('end');
    expect((await result).map((entry) => entry.readerName)).toStrictEqual([readerA]);
  });
});

describe('probeYubiKeyReaders failures', () => {
  it('reports a reader it cannot connect to (e.g. held by scdaemon) as unavailable', async () => {
    const context = new FakeContext();
    const busy = new FakeReader(readerA, { connectError: new Error('SCardConnect error: Sharing violation.') });
    const result = probeYubiKeyReaders(() => context, select, timing);
    context.attach(busy);
    context.attach(new FakeReader(readerB, { card: fakeCard() }));
    expect(await result).toStrictEqual([
      { readerName: readerA, available: false, reason: 'SCardConnect error: Sharing violation.' },
      { readerName: readerB, available: true, value: '9000' },
    ]);
    expect(busy.disconnectCount).toBe(0);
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
    expect(await result).toStrictEqual([{ readerName: readerA, available: false, reason: 'Card is not a YubiKey' }]);
    expect(reader.disconnectCount).toBe(1);
  });

  it('reports a failed disconnect as unavailable', async () => {
    const context = new FakeContext();
    const result = probeYubiKeyReaders(() => context, select, timing);
    context.attach(new FakeReader(readerA, { card: fakeCard(), disconnectError: new Error('reset failed') }));
    expect(await result).toStrictEqual([{ readerName: readerA, available: false, reason: 'reset failed' }]);
  });

  it('describes non-Error failures', async () => {
    const context = new FakeContext();
    const result = probeYubiKeyReaders(
      () => context,
      () => Promise.reject('boom'),
      timing,
    );
    context.attach(new FakeReader(readerA, { card: fakeCard() }));
    expect(await result).toStrictEqual([{ readerName: readerA, available: false, reason: 'boom' }]);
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
    expect(await result).toStrictEqual([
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
    expect(await result).toStrictEqual([{ readerName: readerA, available: true, value: '9000' }]);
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

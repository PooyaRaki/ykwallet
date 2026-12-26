import { faker } from '@faker-js/faker';
import { fakeReaderNames } from '#src/testing/faker.ts';
import { FakeReader } from '#src/testing/fake-reader.ts';
import { vi, expect, describe, test as it } from 'vitest';
import { FakeContext } from '#src/testing/fake-context.ts';
import type { PcscReader } from '#src/core/pcsc/pcsc.types.ts';
import { waitForReaders } from '#src/core/yubikey/reader-wait.ts';
import { DEFAULT_READER_TIMING } from '#src/core/yubikey/yubikey.constants.ts';

/** The shortest wait that still leaves time to plug a YubiKey in, in milliseconds. */
const SHORTEST_WAIT_MS = 5000;

/** The longest wait for a YubiKey that is not there, in milliseconds. */
const LONGEST_WAIT_MS = 10_000;

/** Two reader names, in the order the wait sorts them. */
const [readerA = '', readerB = ''] = fakeReaderNames(2);

/**
 * Waits, with the default timing, for any reader a fresh context announces.
 *
 * @returns {{ context: FakeContext; notFoundMessage: string; readers: Promise<PcscReader[]> }} The context to attach
 * readers to, the message of a timeout, and the wait.
 */
function startWait(): { context: FakeContext; notFoundMessage: string; readers: Promise<PcscReader[]> } {
  const context = new FakeContext();
  const notFoundMessage = faker.lorem.sentence();
  const readers = waitForReaders(context, {
    accept: (): boolean => true,
    timing: DEFAULT_READER_TIMING,
    notFoundMessage,
  });
  return { context, notFoundMessage, readers };
}

/**
 * Runs a test on a clock that only moves when the test moves it: a wait that settles without that used no timer.
 *
 * @param {() => Promise<void>} run - The test.
 *
 * @returns {() => Promise<void>} The test, which puts the real clock back when it ends.
 */
function onStoppedClock(run: () => Promise<void>): () => Promise<void> {
  return async (): Promise<void> => {
    vi.useFakeTimers();
    try {
      await run();
    } finally {
      vi.useRealTimers();
    }
  };
}

describe('waitForReaders with the default timing', () => {
  it(
    'gives up between 5 and 10 seconds when no reader shows up',
    onStoppedClock(async () => {
      const startedAt = Date.now();
      const { notFoundMessage, readers } = startWait();
      const [outcome] = await Promise.allSettled([readers, vi.runAllTimersAsync()]);
      expect(outcome).toStrictEqual({ status: 'rejected', reason: new Error(notFoundMessage) });
      expect(Date.now() - startedAt).toBeGreaterThanOrEqual(SHORTEST_WAIT_MS);
      expect(Date.now() - startedAt).toBeLessThanOrEqual(LONGEST_WAIT_MS);
    }),
  );

  it(
    'returns a card at once, without waiting for more readers',
    onStoppedClock(async () => {
      const { context, readers } = startWait();
      const reader = new FakeReader(readerA);
      context.attach(reader);
      expect(await readers).toStrictEqual([reader]);
      expect(vi.getTimerCount()).toBe(0);
    }),
  );
});

describe('waitForReaders with several readers', () => {
  it(
    'waits for the first status of every announced reader, and sorts them by name',
    onStoppedClock(async () => {
      const { context, readers } = startWait();
      const first = new FakeReader(readerA);
      const second = new FakeReader(readerB);
      context.attachAll([second, first]);
      expect(await readers).toStrictEqual([first, second]);
    }),
  );

  it(
    'leaves out a reader that reports no card',
    onStoppedClock(async () => {
      const { context, readers } = startWait();
      const empty = new FakeReader(readerA);
      const full = new FakeReader(readerB);
      context.attach(empty, false);
      context.attach(full);
      empty.setCardPresent(false);
      expect(await readers).toStrictEqual([full]);
    }),
  );

  it(
    'does not wait for a reader unplugged before its first status',
    onStoppedClock(async () => {
      const { context, readers } = startWait();
      const unplugged = new FakeReader(readerA);
      const full = new FakeReader(readerB);
      context.attach(unplugged, false);
      context.attach(full);
      unplugged.emit('end');
      expect(await readers).toStrictEqual([full]);
    }),
  );

  it(
    'returns the cards it has when another reader never reports before the timeout',
    onStoppedClock(async () => {
      const { context, readers } = startWait();
      const full = new FakeReader(readerB);
      context.attach(new FakeReader(readerA), false);
      context.attach(full);
      const [found] = await Promise.all([readers, vi.runAllTimersAsync()]);
      expect(found).toStrictEqual([full]);
    }),
  );
});

describe('waitForReaders when cards come and go', () => {
  it(
    'keeps waiting for a card when no reader holds one',
    onStoppedClock(async () => {
      const { context, readers } = startWait();
      const reader = new FakeReader(readerA);
      context.attach(reader, false);
      reader.setCardPresent(false);
      await vi.advanceTimersByTimeAsync(faker.number.int({ min: 1, max: SHORTEST_WAIT_MS - 1 }));
      reader.setCardPresent(true);
      expect(await readers).toStrictEqual([reader]);
    }),
  );

  it(
    'drops a card removed while another reader has not reported',
    onStoppedClock(async () => {
      const { context, readers } = startWait();
      const slow = new FakeReader(readerA);
      const removed = new FakeReader(readerB);
      context.attach(slow, false);
      context.attach(removed);
      removed.setCardPresent(false);
      slow.setCardPresent(true);
      expect(await readers).toStrictEqual([slow]);
    }),
  );
});

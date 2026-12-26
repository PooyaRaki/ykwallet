import { faker } from '@faker-js/faker';
import { vi, expect, describe, test as it } from 'vitest';
import { FakeContext } from '#src/testing/fake-context.ts';
import { waitForReaders } from '#src/core/yubikey/reader-wait.ts';
import type { ReaderWait } from '#src/core/yubikey/yubikey.types.ts';
import { DEFAULT_READER_TIMING } from '#src/core/yubikey/yubikey.constants.ts';

/** The shortest wait that still leaves time to plug a YubiKey in, in milliseconds. */
const SHORTEST_WAIT_MS = 5000;

/** The longest wait for a YubiKey that is not there, in milliseconds. */
const LONGEST_WAIT_MS = 10_000;

describe('waitForReaders with the default timing', () => {
  it('gives up between 5 and 10 seconds when no reader shows up', async () => {
    vi.useFakeTimers();
    try {
      const notFoundMessage = faker.lorem.sentence();
      const startedAt = Date.now();
      const wait: ReaderWait = { accept: (): boolean => true, timing: DEFAULT_READER_TIMING, notFoundMessage };
      const [outcome] = await Promise.allSettled([waitForReaders(new FakeContext(), wait), vi.runAllTimersAsync()]);
      expect(outcome).toStrictEqual({ status: 'rejected', reason: new Error(notFoundMessage) });
      expect(Date.now() - startedAt).toBeGreaterThanOrEqual(SHORTEST_WAIT_MS);
      expect(Date.now() - startedAt).toBeLessThanOrEqual(LONGEST_WAIT_MS);
    } finally {
      vi.useRealTimers();
    }
  });
});

import { faker } from '@faker-js/faker';
import { asError } from '#src/testing/as-error.ts';
import { expect, describe, test as it } from 'vitest';
import { retryEntry } from '#src/modules/setup/entry-retry.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { failureOf, runPrompt, successOf } from '#src/testing/prompt-run.ts';
import { EntryRefusedError } from '#src/core/terminal/entry-refused-error.ts';
import { InputCancelledError } from '#src/core/terminal/input-cancelled-error.ts';

/**
 * Builds a read that fails with the given errors, one per call, and then returns `value`.
 *
 * @param {readonly Error[]} failures - What the first calls throw, in order.
 * @param {string} value - What the call after the failures returns.
 *
 * @returns {{ read: () => Promise<string>; calls: () => number }} The read, and how often it was called.
 */
function scriptedRead(failures: readonly Error[], value: string): { read: () => Promise<string>; calls: () => number } {
  let count = 0;
  return {
    read: (): Promise<string> => {
      const failure = failures[count];
      count += 1;
      return failure === undefined ? Promise.resolve(value) : Promise.reject(failure);
    },
    calls: (): number => count,
  };
}

describe('retryEntry', () => {
  it('returns an accepted entry without asking anything', async () => {
    const value = faker.string.alphanumeric(8);
    const { read, calls } = scriptedRead([], value);
    const result = await runPrompt([], (io) => retryEntry(read, io));
    expect(successOf(result)).toBe(value);
    expect(calls()).toBe(1);
    expect(result.screen).toBe('');
  });

  it('shows the refusal and reads again without asking', async () => {
    const value = faker.string.alphanumeric(8);
    const message = faker.lorem.sentence();
    const { read, calls } = scriptedRead([new EntryRefusedError(message)], value);
    const result = await runPrompt([], (io) => retryEntry(read, io));
    expect(successOf(result)).toBe(value);
    expect(calls()).toBe(2);
    expect(result.screen).toBe(`${EMOJI.unavailable} ${message}\n`);
  });

  it('gives up after the third refused attempt', async () => {
    const messages = [faker.lorem.sentence(), faker.lorem.sentence(), faker.lorem.sentence()];
    const failures = messages.map((message) => new EntryRefusedError(message));
    const { read, calls } = scriptedRead(failures, faker.string.alphanumeric(8));
    const result = await runPrompt([], (io) => retryEntry(read, io));
    const error = asError(failureOf(result));
    expect(error.message).toBe(`Gave up after 3 failed attempts: ${messages[2]}`);
    expect(error.cause).toBe(failures[2]);
    expect(calls()).toBe(3);
    expect(result.screen).toBe(`${EMOJI.unavailable} ${messages[0]}\n${EMOJI.unavailable} ${messages[1]}\n`);
  });

  it.each([
    ['a cancellation', new InputCancelledError(faker.lorem.sentence())],
    ['any other error', new Error(faker.lorem.sentence())],
  ])('ends at once on %s, without offering a retry', async (_label, failure) => {
    const { read, calls } = scriptedRead([failure], faker.string.alphanumeric(8));
    const result = await runPrompt([], (io) => retryEntry(read, io));
    expect(failureOf(result)).toBe(failure);
    expect(calls()).toBe(1);
    expect(result.screen).toBe('');
  });
});

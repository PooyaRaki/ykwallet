import { z } from 'zod';
import { faker } from '@faker-js/faker';
import { asError } from '#src/testing/as-error.ts';
import { expect, describe, test as it } from 'bun:test';
import { parseWith } from '#src/shared/validation/validation.ts';

/**
 * Runs `action` and returns the error it throws.
 *
 * @param {() => unknown} action - Code expected to throw.
 *
 * @returns {Error} The thrown error.
 * @throws {Error} If `action` does not throw.
 */
function captureError(action: () => unknown): Error {
  try {
    action();
  } catch (error) {
    return asError(error);
  }
  throw new Error('expected the action to throw');
}

describe('parseWith', () => {
  it('returns the parsed value', () => {
    const value = faker.lorem.word();
    expect(parseWith(z.string(), value, 'thing')).toBe(value);
  });

  it('throws a prefixed error that does not echo the value', () => {
    const secret = faker.internet.password({ length: 20 });
    const { message } = captureError(() => parseWith(z.number(), secret, 'thing'));
    expect(message).toStartWith('Invalid thing:');
    expect(message).not.toContain(secret);
  });
});

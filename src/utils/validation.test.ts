import { describe, expect, test as it } from 'bun:test';
import { z } from 'zod';
import { parseWith } from './validation.ts';

/** Runs `action` and returns the error it throws. */
function captureError(action: () => unknown): Error {
  try {
    action();
  } catch (error) {
    return error as Error;
  }
  throw new Error('expected the action to throw');
}

describe('parseWith', () => {
  it('returns the parsed value', () => {
    expect(parseWith(z.string(), 'ok', 'thing')).toBe('ok');
  });

  it('throws a prefixed error that does not echo the value', () => {
    const secret = 'hunter2-secret';
    const { message } = captureError(() => parseWith(z.number(), secret, 'thing'));
    expect(message).toStartWith('Invalid thing:');
    expect(message).not.toContain(secret);
  });
});

import { asError } from '#src/testing/as-error.ts';
import { expect, describe, test as it } from 'bun:test';
import { failureOf, runPrompt, successOf } from '#src/testing/prompt-run.ts';

describe('prompt-run helpers', () => {
  it('refuses to read a success from a failed run, and a failure from a successful one', async () => {
    const failed = await runPrompt([], () => Promise.reject(new Error('x')));
    expect(asError(failureOf(failed)).message).toBe('x');
    expect(() => successOf(failed)).toThrow('Expected the prompt to succeed');
    const succeeded = await runPrompt([], () => Promise.resolve('ok'));
    expect(successOf(succeeded)).toBe('ok');
    expect(() => failureOf(succeeded)).toThrow('Expected the prompt to fail');
  });
});

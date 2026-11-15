import { describe, expect, test as it } from 'bun:test';
import { askYesNo } from '#src/cli/setup-confirm.ts';
import { failureOf, runPrompt, successOf } from '#src/testing/prompt-run.ts';
import { asError } from '#src/testing/as-error.ts';

describe('prompt-run helpers', () => {
  it('reports a Ctrl+C typed with no prompt open, without failing', async () => {
    const result = await runPrompt([], (_io, terminal) => {
      terminal.type('\u0003');
      return Promise.resolve('ok');
    });
    expect(successOf(result)).toBe('ok');
  });

  it('refuses to read a success from a failed run, and a failure from a successful one', async () => {
    const failed = await runPrompt(['\r'], (io) =>
      askYesNo('question', true, io).then(() => Promise.reject(new Error('x'))),
    );
    expect(asError(failureOf(failed)).message).toBe('x');
    expect(() => successOf(failed)).toThrow('Expected the prompt to succeed');
    const succeeded = await runPrompt(['\r'], (io) => askYesNo('question', true, io));
    expect(() => failureOf(succeeded)).toThrow('Expected the prompt to fail');
  });
});

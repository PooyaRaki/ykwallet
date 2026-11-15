import { faker } from '@faker-js/faker';
import { asError } from '#src/testing/as-error.ts';
import { expect, describe, test as it } from 'vitest';
import { visiblePrompt } from '#src/testing/screen-text.ts';
import { fakePin, fakeAddress } from '#src/testing/faker.ts';
import { InputCancelledError } from '#src/terminal/input-cancelled-error.ts';
import { failureOf, runPrompt, successOf } from '#src/testing/prompt-run.ts';
import { askYesNo, confirmOverwrite } from '#src/features/setup/setup-confirm.ts';

describe('askYesNo', () => {
  const question = faker.lorem.sentence();

  it.each([
    ['y', true],
    ['Y', true],
    ['n', false],
    ['N', false],
  ])('answers %p as %p whatever the default', async (typed, expected) => {
    for (const defaultYes of [true, false]) {
      // biome-ignore lint/performance/noAwaitInLoops: two runs, one after the other.
      const result = await runPrompt([`${typed}\r`], (io) => askYesNo(question, defaultYes, io));
      expect(successOf(result)).toBe(expected);
    }
  });

  it.each([true, false])('answers an empty line with the default %p and shows it as a capital', async (defaultYes) => {
    const result = await runPrompt(['\r'], (io) => askYesNo(question, defaultYes, io));
    expect(successOf(result)).toBe(defaultYes);
    expect(result.screen).toBe(`${visiblePrompt(`${question} (${defaultYes ? 'Y/n' : 'y/N'}): `)}\n`);
  });

  it('rejects anything else and echoes only *', async () => {
    const pin = fakePin();
    const result = await runPrompt([`${pin}\r`], (io) => askYesNo(question, true, io));
    expect(asError(failureOf(result)).message).toBe('Invalid Answer: not an accepted answer');
    expect(result.screen).toEndWith(`: ${'*'.repeat(pin.length)}\n`);
  });

  it('cancels on Ctrl+C', async () => {
    const result = await runPrompt(['\u0003'], (io) => askYesNo(question, true, io));
    expect(failureOf(result)).toBeInstanceOf(InputCancelledError);
  });
});

describe('confirmOverwrite', () => {
  const address = fakeAddress();

  it('names the address and the consequences, and proceeds on "overwrite"', async () => {
    const result = await runPrompt(['overwrite\r'], (io) => confirmOverwrite(address, io));
    expect(result.settled.status).toBe('fulfilled');
    expect(result.screen).toContain(address);
    expect(result.screen).toContain('destroys it for good');
    expect(result.screen).toContain('loses this YubiKey as a signer');
  });

  it.each(['', 'o', 'overwrit'])('aborts on %p', async (typed) => {
    const result = await runPrompt([`${typed}\r`], (io) => confirmOverwrite(address, io));
    expect(asError(failureOf(result)).message).toBe('Setup aborted by user');
  });

  it.each(['yes', 'Overwrite', 'overwrite!'])('rejects %p', async (typed) => {
    const result = await runPrompt([`${typed}\r`], (io) => confirmOverwrite(address, io));
    expect(asError(failureOf(result)).message).toBe('Invalid Confirmation: not an accepted answer');
  });

  it('cancels on Ctrl+D', async () => {
    const result = await runPrompt(['\u0004'], (io) => confirmOverwrite(address, io));
    expect(failureOf(result)).toBeInstanceOf(InputCancelledError);
  });
});

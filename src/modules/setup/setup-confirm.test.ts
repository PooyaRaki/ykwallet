import { faker } from '@faker-js/faker';
import { asError } from '#src/testing/as-error.ts';
import { fakeAddress } from '#src/testing/faker.ts';
import { expect, describe, test as it } from 'vitest';
import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';
import { failureOf, runPrompt, successOf } from '#src/testing/prompt-run.ts';
import { InputCancelledError } from '#src/core/terminal/input-cancelled-error.ts';
import { isWipeConfirmed, confirmOverwrite } from '#src/modules/setup/setup-confirm.ts';

describe('confirmOverwrite', () => {
  const address = fakeAddress();
  const keys = { ethereum: address, bitcoin: undefined, hasOtherAuthenticationKey: false };

  it('names the address and the consequences, and proceeds on "overwrite"', async () => {
    const result = await runPrompt(['overwrite\r'], (io) => confirmOverwrite(keys, io));
    expect(result.settled.status).toBe('fulfilled');
    expect(result.screen).toContain(address);
    expect(result.screen).toContain(SETUP_MESSAGES.overwriteDestroyed);
    expect(result.screen).toContain(SETUP_MESSAGES.overwriteSafeLoss);
    expect(result.screen).not.toContain(SETUP_MESSAGES.overwriteBitcoinHead);
  });

  it.each(['', 'o', 'overwrit'])('aborts on %p', async (typed) => {
    const result = await runPrompt([`${typed}\r`], (io) => confirmOverwrite(keys, io));
    expect(asError(failureOf(result)).message).toBe('Setup aborted by user');
  });

  it.each(['yes', 'Overwrite', 'overwrite!'])('rejects %p', async (typed) => {
    const result = await runPrompt([`${typed}\r`], (io) => confirmOverwrite(keys, io));
    expect(asError(failureOf(result)).message).toBe('Invalid Confirmation: not an accepted answer');
  });

  it('cancels on Ctrl+D', async () => {
    const result = await runPrompt(['\u0004'], (io) => confirmOverwrite(keys, io));
    expect(failureOf(result)).toBeInstanceOf(InputCancelledError);
  });
});

describe('isWipeConfirmed', () => {
  it.each(['y', 'Y'])('wipes on %s', async (answer) => {
    const result = await runPrompt([`${answer}\r`], (io) => isWipeConfirmed(io));
    expect(successOf(result)).toBe(true);
    expect(result.screen).toContain('(y/N)');
  });

  it.each(['n', 'N', ''])('keeps the card on %j', async (answer) => {
    expect(successOf(await runPrompt([`${answer}\r`], (io) => isWipeConfirmed(io)))).toBe(false);
  });

  it('keeps the card on any other character', async () => {
    const other = faker.helpers.arrayElement('abcdefghijklmopqrstuvwxz0123456789'.split(''));
    expect(successOf(await runPrompt([`${other}\r`], (io) => isWipeConfirmed(io)))).toBe(false);
  });

  it('cancels on Ctrl+C', async () => {
    const result = await runPrompt(['\u0003'], (io) => isWipeConfirmed(io));
    expect(failureOf(result)).toBeInstanceOf(InputCancelledError);
  });
});

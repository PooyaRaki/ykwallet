import { asError } from '#src/testing/as-error.ts';
import { expect, describe, test as it } from 'vitest';
import { heading } from '#src/testing/screen-text.ts';
import { emojiTitle } from '#src/core/terminal/layout.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';
import { failureOf, runPrompt, successOf } from '#src/testing/prompt-run.ts';
import { askKeyOrigin, confirmNoBackup } from '#src/modules/setup/key-origin.ts';
import { InputCancelledError } from '#src/core/terminal/input-cancelled-error.ts';

describe('askKeyOrigin', () => {
  it.each([
    ['1', 'seed'],
    ['2', 'card'],
    ['3', 'restore'],
  ] as const)('answers %p with %p, after showing the options once', async (typed, origin) => {
    const result = await runPrompt([`${typed}\r`], (io) => askKeyOrigin(io));
    expect(successOf(result)).toBe(origin);
    expect(result.screen.split(SETUP_MESSAGES.keyOriginOptions)).toHaveLength(2);
    expect(result.screen).toStartWith(
      `${heading(emojiTitle(EMOJI.key, SETUP_MESSAGES.keyOriginTitle))}${SETUP_MESSAGES.keyOriginOptions}`,
    );
  });

  it.each([
    ['an empty line', '\r'],
    ['two digits', '12\r'],
    ['another digit', '4\r'],
    ['a word', 'card\r'],
  ])('asks again after %s', async (_name, typed) => {
    const result = await runPrompt([typed, '2\r'], (io) => askKeyOrigin(io));
    expect(successOf(result)).toBe('card');
    expect(result.screen.split(SETUP_MESSAGES.keyOriginPrompt)).toHaveLength(3);
  });

  it('cancels on Ctrl+C', async () => {
    const result = await runPrompt(['\u0003'], (io) => askKeyOrigin(io));
    expect(failureOf(result)).toBeInstanceOf(InputCancelledError);
  });
});

describe('confirmNoBackup', () => {
  it('goes on after "y", and says there is no backup', async () => {
    const result = await runPrompt(['y\r'], (io) => confirmNoBackup(io));
    expect(result.settled.status).toBe('fulfilled');
    expect(result.screen).toContain(SETUP_MESSAGES.noBackupQuestion);
  });

  it.each(['n\r', '\r'])('aborts on %p', async (typed) => {
    const result = await runPrompt([typed], (io) => confirmNoBackup(io));
    expect(asError(failureOf(result)).message).toBe('Setup aborted by user');
  });

  it('cancels on Ctrl+D', async () => {
    const result = await runPrompt(['\u0004'], (io) => confirmNoBackup(io));
    expect(failureOf(result)).toBeInstanceOf(InputCancelledError);
  });
});

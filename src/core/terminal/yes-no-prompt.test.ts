import { faker } from '@faker-js/faker';
import { fakePin } from '#src/testing/faker.ts';
import { asError } from '#src/testing/as-error.ts';
import { expect, describe, test as it } from 'vitest';
import { visiblePrompt } from '#src/testing/screen-text.ts';
import { isAnsweredYes } from '#src/core/terminal/yes-no-prompt.ts';
import { failureOf, runPrompt, successOf } from '#src/testing/prompt-run.ts';
import { InputCancelledError } from '#src/core/terminal/input-cancelled-error.ts';

describe('isAnsweredYes', () => {
  const question = faker.lorem.sentence();

  it.each([
    ['y', true],
    ['Y', true],
    ['n', false],
    ['N', false],
  ])('answers %p as %p whatever the default', async (typed, expected) => {
    for (const defaultYes of [true, false]) {
      const result = await runPrompt([`${typed}\r`], (io) => isAnsweredYes(question, defaultYes, io));
      expect(successOf(result)).toBe(expected);
    }
  });

  it.each([true, false])('answers an empty line with the default %p and shows it as a capital', async (defaultYes) => {
    const result = await runPrompt(['\r'], (io) => isAnsweredYes(question, defaultYes, io));
    expect(successOf(result)).toBe(defaultYes);
    const prompt = `${question} (${defaultYes ? 'Y/n' : 'y/N'}): `;
    expect(result.screen).toBe(`${visiblePrompt(prompt)}\n`);
  });

  it('rejects anything else and echoes only *', async () => {
    const pin = fakePin();
    const result = await runPrompt([`${pin}\r`], (io) => isAnsweredYes(question, true, io));
    expect(asError(failureOf(result)).message).toBe('Invalid Answer: not an accepted answer');
    expect(result.screen).toEndWith(`: ${'*'.repeat(pin.length)}\n`);
  });

  it('cancels on Ctrl+C', async () => {
    const result = await runPrompt(['\u0003'], (io) => isAnsweredYes(question, true, io));
    expect(failureOf(result)).toBeInstanceOf(InputCancelledError);
  });
});

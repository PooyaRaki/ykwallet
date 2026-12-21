import { faker } from '@faker-js/faker';
import { expect, describe, test as it } from 'vitest';
import { mnemonicRuns } from '#src/testing/setup-run.ts';
import { wordIndices } from '#src/testing/mnemonic-words.ts';
import { readSeedPhrase } from '#src/modules/setup/seed-entry.ts';
import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';
import { TERMINAL_MESSAGES } from '#src/core/terminal/terminal.messages.ts';
import { InputCancelledError } from '#src/core/terminal/input-cancelled-error.ts';
import { fakeSeedWord, fakeSeedPhrase, fakeInvalidSeedPhrase } from '#src/testing/faker.ts';
import { failureOf, runPrompt, successOf, areAllZeroed, withAllocations } from '#src/testing/prompt-run.ts';

/**
 * Turns a phrase into one typed entry per word.
 *
 * @param {string} phrase - Words separated by single spaces.
 *
 * @returns {string[]} Each word followed by Enter.
 */
function typedWords(phrase: string): string[] {
  return phrase.split(' ').map((word) => `${word}\r`);
}

/**
 * Types a phrase with refused entries before the word at a given position.
 *
 * @param {string} phrase - Words separated by single spaces.
 * @param {number} position - 1-based position of the word the refused entries come before.
 * @param {readonly string[]} refused - The entries to type first, each without Enter.
 *
 * @returns {string[]} One entry per prompt.
 */
function typedWithRefusals(phrase: string, position: number, refused: readonly string[]): string[] {
  const typed = typedWords(phrase);
  typed.splice(position - 1, 0, ...refused.map((entry) => `${entry}\r`));
  return typed;
}

describe('readSeedPhrase', () => {
  it('reads 24 words into their indices, and never shows them', async () => {
    const phrase = fakeSeedPhrase();
    const result = await runPrompt(typedWords(phrase), (io) => readSeedPhrase(io));

    expect(successOf(result)).toStrictEqual(wordIndices(phrase));
    expect(result.screen).toContain(SETUP_MESSAGES.seedWordPrompt(1, 24));
    expect(result.screen).toContain(SETUP_MESSAGES.seedWordPrompt(24, 24));
    expect(mnemonicRuns(result.screen, phrase, 2)).toStrictEqual([]);
  });

  it('asks the same word again after a word in upper case, without showing it', async () => {
    const phrase = fakeSeedPhrase();
    const position = faker.number.int({ min: 1, max: 24 });
    const wrong = (phrase.split(' ')[position - 1] ?? '').toUpperCase();
    const result = await runPrompt(typedWithRefusals(phrase, position, [wrong]), (io) => readSeedPhrase(io));

    expect(successOf(result)).toStrictEqual(wordIndices(phrase));
    expect(result.screen).toContain(SETUP_MESSAGES.seedWordUnknown);
    expect(result.screen.split(SETUP_MESSAGES.seedWordPrompt(position, 24))).toHaveLength(3);
    expect(result.screen).not.toContain(wrong);
  });

  it('refuses a word longer than 8 bytes while it is typed', async () => {
    const phrase = fakeSeedPhrase();
    const long = faker.string.alpha({ casing: 'lower', length: 9 });
    const result = await runPrompt(typedWithRefusals(phrase, 1, [long]), (io) => readSeedPhrase(io));

    expect(successOf(result)).toStrictEqual(wordIndices(phrase));
  });

  it('refuses a prefix of a word instead of completing it', async () => {
    const phrase = fakeSeedPhrase();
    const position = faker.number.int({ min: 1, max: 24 });
    const prefix = (phrase.split(' ')[position - 1] ?? '').slice(0, 2);
    const result = await runPrompt(typedWithRefusals(phrase, position, [prefix]), (io) => readSeedPhrase(io));

    expect(successOf(result)).toStrictEqual(wordIndices(phrase));
    expect(result.screen).toContain(SETUP_MESSAGES.seedWordUnknown);
  });

  it('stops after 3 refusals of one word', async () => {
    const refused = faker.helpers.multiple(() => fakeSeedWord().toUpperCase(), { count: 3 });
    const result = await runPrompt(typedWithRefusals(fakeSeedPhrase(), 1, refused), (io) => readSeedPhrase(io));

    expect(failureOf(result)).toStrictEqual(
      new Error(TERMINAL_MESSAGES.tooManyAttempts(SETUP_MESSAGES.seedWordUnknown)),
    );
  });
});

describe('readSeedPhrase failures', () => {
  it('refuses 24 words with a wrong checksum, without naming them, and zeroes everything', async () => {
    const phrase = fakeInvalidSeedPhrase();
    const { value: result, buffers } = await withAllocations(() =>
      runPrompt(typedWords(phrase), (io) => readSeedPhrase(io)),
    );

    expect(failureOf(result)).toStrictEqual(new Error(SETUP_MESSAGES.invalidSeedPhrase));
    expect(mnemonicRuns(result.screen, phrase, 2)).toStrictEqual([]);
    expect(areAllZeroed(buffers)).toBe(true);
  });

  it('zeroes every entry when cancelled at word 12', async () => {
    const typed = typedWords(fakeSeedPhrase()).slice(0, 11);
    const { value: result, buffers } = await withAllocations(() =>
      runPrompt([...typed, '\u0003'], (io) => readSeedPhrase(io)),
    );

    expect(failureOf(result)).toBeInstanceOf(InputCancelledError);
    expect(areAllZeroed(buffers)).toBe(true);
  });
});

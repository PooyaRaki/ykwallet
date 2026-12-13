import { faker } from '@faker-js/faker';
import { expect, describe, test as it } from 'vitest';
import { fakeWord, fakeAddress } from '#src/testing/faker.ts';
import { readArguments } from '#src/core/router/read-arguments.ts';
import type { OptionTypes } from '#src/core/router/router.types.ts';
import { ROUTER_MESSAGES } from '#src/core/router/router.messages.ts';

/** The options every case declares: one that takes a value and one that does not. */
const OPTIONS: OptionTypes = { signer: 'string', yes: 'boolean' };

/**
 * A random command path, one or two words.
 *
 * @returns {string[]} The path.
 */
function fakePath(): string[] {
  return faker.helpers.multiple(fakeWord, { count: { min: 1, max: 2 } });
}

describe('readArguments', () => {
  it('keeps positionals in order', () => {
    const words = faker.helpers.multiple(fakeWord, { count: { min: 1, max: 4 } });
    expect(readArguments(words, OPTIONS, fakePath())).toEqual({ positionals: words, options: {} });
  });

  it('keys options by the flag as typed', () => {
    const signer = fakeAddress();
    expect(readArguments(['--signer', signer, '--yes'], OPTIONS, fakePath()).options).toEqual({
      '--signer': signer,
      '--yes': true,
    });
  });

  it('reads a string flag without a value as true', () => {
    expect(readArguments(['--signer'], OPTIONS, fakePath()).options).toEqual({ '--signer': true });
  });

  it('never takes a following flag as a value', () => {
    expect(readArguments(['--signer', '--yes'], OPTIONS, fakePath()).options).toEqual({ '--signer': true });
  });

  it('keeps an unknown flag with its dashes', () => {
    expect(readArguments(['--foo', '-x'], OPTIONS, fakePath()).options).toEqual({ '--foo': true, '-x': true });
  });

  it('reads an inline value', () => {
    const signer = fakeAddress();
    expect(readArguments([`--signer=${signer}`], OPTIONS, fakePath()).options).toEqual({ '--signer': signer });
  });

  it('refuses a repeated flag', () => {
    const path = fakePath();
    expect(() => readArguments(['--signer', fakeAddress(), '--signer', fakeAddress()], OPTIONS, path)).toThrow(
      ROUTER_MESSAGES.repeatedOption('--signer', path),
    );
  });

  it('refuses the -- terminator', () => {
    const path = fakePath();
    expect(() => readArguments(['--', fakeWord()], OPTIONS, path)).toThrow(ROUTER_MESSAGES.unknownOption('--', path));
  });

  it('refuses grouped short flags as one word', () => {
    const path = fakePath();
    expect(() => readArguments(['-hV'], OPTIONS, path)).toThrow(ROUTER_MESSAGES.unknownOption('-hV', path));
  });
});

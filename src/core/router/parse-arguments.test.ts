import { faker } from '@faker-js/faker';
import { expect, describe, test as it } from 'vitest';
import { fakeWord, fakeAddress } from '#src/testing/faker.ts';
import { optionsSchema } from '#src/core/router/options-schema.ts';
import type { OptionTypes } from '#src/core/router/router.types.ts';
import { parseArguments } from '#src/core/router/parse-arguments.ts';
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

/**
 * Parses options alone, with no positionals.
 *
 * @param {readonly string[]} path - The command path the errors point to.
 * @param {Readonly<Record<string, string | true>>} options - The options as read.
 *
 * @returns {Readonly<Record<string, string | true>>} The options the schema accepted.
 */
function parseOptions(
  path: readonly string[],
  options: Readonly<Record<string, string | true>>,
): Readonly<Record<string, string | true>> {
  return parseArguments(optionsSchema(path, OPTIONS), options);
}

describe('optionsSchema through parseArguments', () => {
  it('refuses an unknown flag with the unknown-option text and the path', () => {
    const path = fakePath();
    expect(() => parseOptions(path, { '--foo': true })).toThrow(ROUTER_MESSAGES.unknownOption('--foo', path));
  });

  it.each(['--constructor', '--toString', '--__proto__'])('refuses %s, a name every object inherits', (flag) => {
    const path = fakePath();
    const options = Object.fromEntries([[flag, true] as const]);
    expect(() => parseOptions(path, options)).toThrow(ROUTER_MESSAGES.unknownOption(flag, path));
  });

  it('refuses a string flag without a value', () => {
    const path = fakePath();
    expect(() => parseOptions(path, { '--signer': true })).toThrow(ROUTER_MESSAGES.missingValue('--signer', path));
  });

  it('refuses a value on a boolean flag', () => {
    const path = fakePath();
    expect(() => parseOptions(path, { '--yes': fakeWord() })).toThrow(ROUTER_MESSAGES.unexpectedValue('--yes', path));
  });

  it('returns the options it accepts', () => {
    const options = { '--signer': fakeAddress(), '--yes': true } as const;
    expect(parseOptions(fakePath(), options)).toStrictEqual(options);
  });
});

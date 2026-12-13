import { parseArgs } from 'node:util';
import { ROUTER_MESSAGES } from '#src/core/router/router.messages.ts';
import type { OptionTypes, ParsedOptions, ParsedArguments } from '#src/core/router/router.types.ts';

/**
 * Reads the value of one option token. A separate word starting with `-` is a flag, never a value: `--signer --yes`
 * has no signer.
 *
 * @param {string | undefined} value - The value `parseArgs` read for the option, if any.
 * @param {boolean | undefined} inlineValue - Whether that value came after `=` in the same word.
 *
 * @returns {string | true} The value, or `true` when the option has none.
 */
function optionValue(value: string | undefined, inlineValue: boolean | undefined): string | true {
  if (value === undefined || (inlineValue === false && value.startsWith('-'))) {
    return true;
  }
  return value;
}

/**
 * Reads a command's arguments into positionals and options, refusing what no schema could see once they are read: a
 * flag typed twice (the second would hide the first), the `--` terminator, and several short flags in one word. Every
 * other flag is kept as typed, known or not, for the command's schema to judge.
 *
 * @param {readonly string[]} args - The arguments after the command's path.
 * @param {OptionTypes} options - The options the command declares, so a flag's value is read as its value.
 * @param {readonly string[]} path - The command's path, for the `--help` hint of an error.
 *
 * @returns {ParsedArguments} The positionals in order, and each flag with its value or `true` when it has none. A
 * separate word starting with `-` is never read as a value, so `--signer --yes` reads `--signer` as having none.
 * @throws {Error} For a repeated flag, `--`, or grouped short flags.
 */
export function readArguments(args: readonly string[], options: OptionTypes, path: readonly string[]): ParsedArguments {
  const config = Object.fromEntries(Object.entries(options).map(([name, type]) => [name, { type }]));
  const { tokens } = parseArgs({
    args: [...args],
    options: config,
    strict: false,
    allowPositionals: true,
    tokens: true,
  });
  const positionals: string[] = [];
  const parsed: ParsedOptions = {};
  const optionWords = new Set<number>();
  for (const token of tokens) {
    if (token.kind === 'positional') {
      positionals.push(token.value);
    } else if (token.kind === 'option-terminator') {
      throw new Error(ROUTER_MESSAGES.unknownOption('--', path));
    } else if (optionWords.has(token.index)) {
      throw new Error(ROUTER_MESSAGES.unknownOption(args[token.index] ?? token.rawName, path));
    } else if (Object.hasOwn(parsed, token.rawName)) {
      throw new Error(ROUTER_MESSAGES.repeatedOption(token.rawName, path));
    } else {
      optionWords.add(token.index);
      parsed[token.rawName] = optionValue(token.value, token.inlineValue);
    }
  }
  return { positionals, options: parsed };
}

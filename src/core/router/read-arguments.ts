import { parseArgs } from 'node:util';
import { ROUTER_MESSAGES } from '#src/core/router/router.messages.ts';
import type {
  Token,
  OptionToken,
  OptionTypes,
  OptionValue,
  ParsedOptions,
  ParsedArguments,
} from '#src/core/router/router.types.ts';

/**
 * Reads the value of one flag. An inline value (`--chain-id=1`) is its value. A flag the command declares as taking a
 * value also takes the next word, when that word is not a flag: `--chain-id 1` has the value `1`, while
 * `--chain-id -1` has none and `-1` is read as a flag of its own.
 *
 * @param {OptionToken} token - The flag, as `parseArgs` read it.
 * @param {Token | undefined} next - The token after it, if any.
 * @param {OptionTypes} options - The options the command declares.
 *
 * @returns {OptionValue} The value, or `true` when the flag has none, and whether it took the next word.
 */
function optionValue(token: OptionToken, next: Token | undefined, options: OptionTypes): OptionValue {
  if (token.value !== undefined) {
    return { value: token.value, takesNext: false };
  }
  const doesTakeValue = token.rawName === `--${token.name}` && options[token.name] === 'string';
  if (doesTakeValue && next?.kind === 'positional' && next.index === token.index + 1) {
    return { value: next.value, takesNext: true };
  }
  return { value: true, takesNext: false };
}

/**
 * Refuses a flag no schema could judge once it is read: one typed twice, the second hiding the first, and one of several
 * short flags written in one word (`-hV`).
 *
 * @param {OptionToken} token - The flag.
 * @param {string} word - The word it was read from, as typed.
 * @param {ParsedOptions} parsed - The flags read so far.
 * @param {readonly string[]} path - The command's path, for the `--help` hint.
 *
 * @throws {Error} For a repeated flag or grouped short flags.
 */
function refuseOption(token: OptionToken, word: string, parsed: ParsedOptions, path: readonly string[]): void {
  if (!token.rawName.startsWith('--') && word !== token.rawName) {
    throw new Error(ROUTER_MESSAGES.unknownOption(word, path));
  }
  if (Object.hasOwn(parsed, token.rawName)) {
    throw new Error(ROUTER_MESSAGES.repeatedOption(token.rawName, path));
  }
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
 * word starting with `-` is never read as a value, so `--signer --yes` reads both flags, `--signer` with none.
 * @throws {Error} For a repeated flag, `--`, or grouped short flags.
 */
export function readArguments(args: readonly string[], options: OptionTypes, path: readonly string[]): ParsedArguments {
  // parseArgs is told no options, so it reads every flag alone and never takes a following word as a value, even one
  // starting with `-`; optionValue pairs a value with its flag instead.
  const { tokens } = parseArgs({ args: [...args], strict: false, allowPositionals: true, tokens: true });
  const positionals: string[] = [];
  const parsed: ParsedOptions = {};
  const valueWords = new Set<number>();
  for (const [position, token] of tokens.entries()) {
    if (token.kind === 'option-terminator') {
      throw new Error(ROUTER_MESSAGES.unknownOption('--', path));
    }
    if (token.kind === 'positional') {
      if (!valueWords.has(token.index)) {
        positionals.push(token.value);
      }
    } else {
      refuseOption(token, args[token.index] ?? token.rawName, parsed, path);
      const { value, takesNext } = optionValue(token, tokens[position + 1], options);
      parsed[token.rawName] = value;
      if (takesNext) {
        valueWords.add(token.index + 1);
      }
    }
  }
  return { positionals, options: parsed };
}

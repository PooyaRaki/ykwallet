import { ROUTER_MESSAGES } from '#src/core/router/router.messages.ts';

/**
 * Builds the error for a word that names nothing at its level: an option when it starts with `-`, a command otherwise.
 *
 * @param {string} word - The word, as typed.
 * @param {readonly string[]} path - The path of the level it was typed at, for the `--help` hint.
 *
 * @returns {Error} The error, ready to report.
 */
export function unknownWord(word: string, path: readonly string[]): Error {
  return new Error(
    word.startsWith('-') ? ROUTER_MESSAGES.unknownOption(word, path) : ROUTER_MESSAGES.unknownCommand(word, path),
  );
}

import { localize } from '#src/shared/i18n/localize.ts';

/** The English text of the router: the reference every other locale follows. */
const EN = {
  /** A word that names no command at its level; the word, then the path of that level. */
  unknownCommand: (word: string, path: readonly string[]): string =>
    `Unknown command "${word}". Run ${['ykwallet', ...path].join(' ')} --help.`,
  /** A flag that names no option at its level; the flag, then the path of that level. */
  unknownOption: (word: string, path: readonly string[]): string =>
    `Unknown option "${word}". Run ${['ykwallet', ...path].join(' ')} --help.`,
  /** A flag that takes a value was given none; the flag, then the command's path. */
  missingValue: (flag: string, path: readonly string[]): string =>
    `Option "${flag}" needs a value. Run ${['ykwallet', ...path].join(' ')} --help.`,
  /** A flag that takes no value was given one; the flag, then the command's path. */
  unexpectedValue: (flag: string, path: readonly string[]): string =>
    `Option "${flag}" takes no value. Run ${['ykwallet', ...path].join(' ')} --help.`,
  /** A flag typed twice; the flag, then the command's path. */
  repeatedOption: (flag: string, path: readonly string[]): string =>
    `Option "${flag}" is given more than once. Run ${['ykwallet', ...path].join(' ')} --help.`,
  /** An option of a route has no summary, a wiring mistake; the flag. */
  noOptionSummary: (flag: string): string => `Option "${flag}" has no summary.`,
  /** A help flag with other arguments, or not last; the flag, then the path typed before it. */
  helpAlone: (flag: string, path: readonly string[]): string =>
    `Option "${flag}" takes no other arguments. Run ${['ykwallet', ...path].join(' ')} --help.`,
};

/** The text of the router, in the locale of the environment. */
export const ROUTER_MESSAGES: typeof EN = localize<typeof EN>({ en: EN });

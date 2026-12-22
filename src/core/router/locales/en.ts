/** The English text of the router: the reference every other locale follows. */
export const EN = {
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
  /** The help route was given arguments of its own, which the CLI never does; the flag, then the path. */
  helpAlone: (flag: string, path: readonly string[]): string =>
    `Option "${flag}" takes no other arguments. Run ${['ykwallet', ...path].join(' ')} --help.`,
};

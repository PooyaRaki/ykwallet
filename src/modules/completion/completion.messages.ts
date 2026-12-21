import { localize } from '#src/shared/i18n/localize.ts';

/** The English text of `ykwallet completion`: the reference every other locale follows. */
const EN = {
  /** One line on `ykwallet completion`, for the overview. */
  summary: 'Set up Tab completion',
  /** Usage line of `ykwallet completion install`. */
  usage: 'Usage: ykwallet completion install [zsh | bash]',
  /** Help of `ykwallet completion install --help`: the usage line, what the command does and its options. */
  help:
    'Usage: ykwallet completion install [zsh | bash]\n' +
    '\n' +
    'Sets up Tab completion for your shell, or for the one you name. It shows the line it adds to the startup file\n' +
    'of the shell (such as ~/.zshrc) and, after you answer y, adds it. Nothing else in the file changes. To undo it,\n' +
    'remove that line.\n' +
    '\n' +
    'Options:\n' +
    '  -h, --help   Show this help',
  /** One line on `ykwallet completion install`, for the overview. */
  installSummary: 'Set up Tab completion for zsh or bash',
  /** More than one argument; the usage line follows. */
  oneShell: (usage: string): string => `Expected at most one shell. ${usage}`,
  /** A shell without a completion script. */
  shellFormat: 'must be zsh or bash',
  /** Name of the environment variables, in errors about them. */
  environmentContext: 'environment',
  /** `SHELL` does not name zsh or bash. */
  unknownShell:
    'Tab completion works in zsh and bash, and your shell does not seem to be one of them. To set it up for one, run: ykwallet completion install zsh (or bash)',
  /** Windows has neither shell. */
  notOnWindows: 'Tab completion works in zsh and bash, on Linux and macOS only',
  /** The running copy has no completion script, as in a clone that was not built; the missing file follows. */
  noScript: (path: string): string =>
    `This copy of ykwallet has no completion script (${path}). In a clone, run yarn build first.`,
  /** What is about to change: the startup file, then the line added to it. */
  plan: (startupFile: string, line: string): string =>
    `This line will be added at the end of ${startupFile}:\n\n${line}\n`,
  /** Asks to add the line. */
  question: 'Add it?',
  /** The question was not answered with yes. */
  aborted: 'Tab completion was not set up: nothing was changed',
  /** The line was added: the shell, then the startup file. */
  installed: (shell: string, startupFile: string): string =>
    `Tab completion for ${shell} is set up in ${startupFile}. Open a new terminal to use it.`,
  /** The line was already there: the shell, then the startup file. */
  alreadyInstalled: (shell: string, startupFile: string): string =>
    `Tab completion for ${shell} is already set up in ${startupFile}. If Tab does not work, open a new terminal.`,
};

/** The text of `ykwallet completion`, in the locale of the environment. */
export const COMPLETION_MESSAGES: typeof EN = localize<typeof EN>({ en: EN });

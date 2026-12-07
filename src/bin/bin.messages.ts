import { localize } from '#src/shared/i18n/localize.ts';
import type { CommandSummary } from '#src/bin/bin.types.ts';

/** The English text of the `yksafe` command itself: the reference every other locale follows. */
const EN = {
  /** The overview of `yksafe`, `yksafe help` and `yksafe --help`: usage, the commands, the options. */
  overview: (commands: readonly CommandSummary[]): string => {
    const width = Math.max(...commands.map((command) => command.name.length));
    const lines = commands.map((command) => `  ${command.name.padEnd(width)}   ${command.summary}`);
    return [
      'Usage: yksafe <command> [options]',
      '',
      'Commands:',
      ...lines,
      '',
      'Options:',
      '  -h, --help      Show this help',
      '  -V, --version   Show the version',
      '',
      'Run yksafe help <command> for the help of one command.',
    ].join('\n');
  },
  /** The first argument names no command; the name follows. */
  unknownCommand: (name: string): string => `Unknown command "${name}". Run yksafe --help to see the commands.`,
  /** The running Node.js is older than the package supports; the running and the oldest supported versions follow. */
  nodeTooOld: (current: string, minimum: string): string =>
    `yksafe needs Node.js ${minimum} or later, and this is Node.js ${current}. Install a newer Node.js and run it again.`,
  /** One line on `yksafe setup`, for the overview. */
  setupSummary: 'Set up a YubiKey for signing (writes to the card)',
  /** One line on `yksafe sign`, for the overview. */
  signSummary: 'Sign a Safe transaction with a YubiKey',
  /** One line on `yksafe address`, for the overview. */
  addressSummary: 'Print the signer address of a YubiKey, proven with the user PIN',
};

/** The text of the `yksafe` command itself, in the locale of the environment. */
export const BIN_MESSAGES: typeof EN = localize<typeof EN>({ en: EN });

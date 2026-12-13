import { localize } from '#src/shared/i18n/localize.ts';
import type { CommandSummary } from '#src/cli/cli.types.ts';

/** The English text of the `ykwallet` command itself: the reference every other locale follows. */
const EN = {
  /** The overview of `ykwallet`, `ykwallet help` and `ykwallet --help`: usage, the commands, the options. */
  overview: (commands: readonly CommandSummary[]): string => {
    const width = Math.max(...commands.map((command) => command.name.length));
    const lines = commands.map((command) => `  ${command.name.padEnd(width)}   ${command.summary}`);
    return [
      'Usage: ykwallet <command> [options]',
      '',
      'Commands:',
      ...lines,
      '',
      'Options:',
      '  -h, --help      Show this help',
      '  -V, --version   Show the version',
      '',
      'Run ykwallet help <command> for the help of one command.',
      '',
      'Not affiliated with or endorsed by Yubico or Safe Ecosystem Foundation.',
    ].join('\n');
  },
  /** The first argument names no command; the name follows. */
  unknownCommand: (name: string): string => `Unknown command "${name}". Run ykwallet --help to see the commands.`,
  /** The running Node.js is older than the package supports; the running and the oldest supported versions follow. */
  nodeTooOld: (current: string, minimum: string): string =>
    `ykwallet needs Node.js ${minimum} or later, and this is Node.js ${current}. Install a newer Node.js and run it again.`,
};

/** The text of the `ykwallet` command itself, in the locale of the environment. */
export const CLI_MESSAGES: typeof EN = localize<typeof EN>({ en: EN });

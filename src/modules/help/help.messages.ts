import { localize } from '#src/shared/i18n/localize.ts';
import type { OptionSummary, CommandSummary } from '#src/modules/help/help.types.ts';

/** The English text of the help: the reference every other locale follows. */
const EN = {
  /** One line for the overview: what `-h` and `--help` do. */
  summary: 'Show this help',
  /** The overview of one level: usage, its commands, its options, and how to get the help of one command. */
  overview: (
    path: readonly string[],
    commands: readonly CommandSummary[],
    options: readonly OptionSummary[],
  ): string => {
    const prefix = ['ykwallet', ...path].join(' ');
    const commandWidth = Math.max(...commands.map((command) => command.name.length));
    const optionNames = options.map((option) => option.names.join(', '));
    const optionWidth = Math.max(...optionNames.map((names) => names.length));
    return [
      `Usage: ${prefix} <command> [options]`,
      '',
      'Commands:',
      ...commands.map((command) => `  ${command.name.padEnd(commandWidth)}   ${command.summary}`),
      '',
      'Options:',
      ...options.map((option, index) => `  ${(optionNames[index] ?? '').padEnd(optionWidth)}   ${option.summary}`),
      '',
      `Run ${prefix} <command> --help for the help of one command.`,
    ].join('\n');
  },
};

/** The German text of the help. */
const DE: typeof EN = {
  summary: 'Diese Hilfe anzeigen',
  overview: (
    path: readonly string[],
    commands: readonly CommandSummary[],
    options: readonly OptionSummary[],
  ): string => {
    const prefix = ['ykwallet', ...path].join(' ');
    const commandWidth = Math.max(...commands.map((command) => command.name.length));
    const optionNames = options.map((option) => option.names.join(', '));
    const optionWidth = Math.max(...optionNames.map((names) => names.length));
    return [
      `Aufruf: ${prefix} <Befehl> [Optionen]`,
      '',
      'Befehle:',
      ...commands.map((command) => `  ${command.name.padEnd(commandWidth)}   ${command.summary}`),
      '',
      'Optionen:',
      ...options.map((option, index) => `  ${(optionNames[index] ?? '').padEnd(optionWidth)}   ${option.summary}`),
      '',
      `Die Hilfe zu einem Befehl zeigt ${prefix} <Befehl> --help.`,
    ].join('\n');
  },
};

/** The text of the help, in the locale of the environment. */
export const HELP_MESSAGES: typeof EN = localize<typeof EN>({ en: EN, de: DE });

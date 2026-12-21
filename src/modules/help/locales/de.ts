import type { Messages } from '#src/modules/help/locales/messages.types.ts';
import type { OptionSummary, CommandSummary } from '#src/modules/help/help.types.ts';

/** The German text of the help. */
export const DE: Messages = {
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

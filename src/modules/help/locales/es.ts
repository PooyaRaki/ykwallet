import type { OptionSummary, CommandSummary } from '#src/modules/help/help.types.ts';

/** The Spanish text of the help. */
export const ES = {
  summary: 'Mostrar esta ayuda',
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
      `Uso: ${prefix} <comando> [opciones]`,
      '',
      'Comandos:',
      ...commands.map((command) => `  ${command.name.padEnd(commandWidth)}   ${command.summary}`),
      '',
      'Opciones:',
      ...options.map((option, index) => `  ${(optionNames[index] ?? '').padEnd(optionWidth)}   ${option.summary}`),
      '',
      `Ejecute ${prefix} <comando> --help para ver la ayuda de un comando.`,
    ].join('\n');
  },
};

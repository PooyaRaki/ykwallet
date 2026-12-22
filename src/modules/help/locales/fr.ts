import type { OptionSummary, CommandSummary } from '#src/modules/help/help.types.ts';

/** The French text of the help. */
export const FR = {
  summary: 'Afficher cette aide',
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
      `Utilisation : ${prefix} <commande> [options]`,
      '',
      'Commandes :',
      ...commands.map((command) => `  ${command.name.padEnd(commandWidth)}   ${command.summary}`),
      '',
      'Options :',
      ...options.map((option, index) => `  ${(optionNames[index] ?? '').padEnd(optionWidth)}   ${option.summary}`),
      '',
      `Exécutez ${prefix} <commande> --help pour afficher l’aide d’une commande.`,
    ].join('\n');
  },
};

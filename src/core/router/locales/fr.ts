/** The French text of the router. */
export const FR = {
  unknownCommand: (word: string, path: readonly string[]): string =>
    `Commande inconnue : « ${word} ». Exécutez ${['ykwallet', ...path].join(' ')} --help.`,
  unknownOption: (word: string, path: readonly string[]): string =>
    `Option inconnue : « ${word} ». Exécutez ${['ykwallet', ...path].join(' ')} --help.`,
  missingValue: (flag: string, path: readonly string[]): string =>
    `L’option « ${flag} » nécessite une valeur. Exécutez ${['ykwallet', ...path].join(' ')} --help.`,
  unexpectedValue: (flag: string, path: readonly string[]): string =>
    `L’option « ${flag} » n’accepte pas de valeur. Exécutez ${['ykwallet', ...path].join(' ')} --help.`,
  repeatedOption: (flag: string, path: readonly string[]): string =>
    `L’option « ${flag} » est indiquée plusieurs fois. Exécutez ${['ykwallet', ...path].join(' ')} --help.`,
  noOptionSummary: (flag: string): string => `L’option « ${flag} » n’a pas de résumé.`,
  helpAlone: (flag: string, path: readonly string[]): string =>
    `L’option « ${flag} » n’accepte pas d’autres arguments. Exécutez ${['ykwallet', ...path].join(' ')} --help.`,
};

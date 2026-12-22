/** The Spanish text of the router. */
export const ES = {
  unknownCommand: (word: string, path: readonly string[]): string =>
    `Comando desconocido: «${word}». Ejecute ${['ykwallet', ...path].join(' ')} --help.`,
  unknownOption: (word: string, path: readonly string[]): string =>
    `Opción desconocida: «${word}». Ejecute ${['ykwallet', ...path].join(' ')} --help.`,
  missingValue: (flag: string, path: readonly string[]): string =>
    `La opción «${flag}» necesita un valor. Ejecute ${['ykwallet', ...path].join(' ')} --help.`,
  unexpectedValue: (flag: string, path: readonly string[]): string =>
    `La opción «${flag}» no admite ningún valor. Ejecute ${['ykwallet', ...path].join(' ')} --help.`,
  repeatedOption: (flag: string, path: readonly string[]): string =>
    `La opción «${flag}» aparece más de una vez. Ejecute ${['ykwallet', ...path].join(' ')} --help.`,
  noOptionSummary: (flag: string): string => `La opción «${flag}» no tiene resumen.`,
  helpAlone: (flag: string, path: readonly string[]): string =>
    `La opción «${flag}» no admite otros argumentos. Ejecute ${['ykwallet', ...path].join(' ')} --help.`,
};

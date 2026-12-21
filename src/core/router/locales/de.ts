import type { Messages } from '#src/core/router/locales/messages.types.ts';

/** The German text of the router. */
export const DE: Messages = {
  unknownCommand: (word: string, path: readonly string[]): string =>
    `Unbekannter Befehl „${word}“. Hilfe: ${['ykwallet', ...path].join(' ')} --help`,
  unknownOption: (word: string, path: readonly string[]): string =>
    `Unbekannte Option „${word}“. Hilfe: ${['ykwallet', ...path].join(' ')} --help`,
  missingValue: (flag: string, path: readonly string[]): string =>
    `Die Option „${flag}“ braucht einen Wert. Hilfe: ${['ykwallet', ...path].join(' ')} --help`,
  unexpectedValue: (flag: string, path: readonly string[]): string =>
    `Die Option „${flag}“ nimmt keinen Wert an. Hilfe: ${['ykwallet', ...path].join(' ')} --help`,
  repeatedOption: (flag: string, path: readonly string[]): string =>
    `Die Option „${flag}“ ist mehrfach angegeben. Hilfe: ${['ykwallet', ...path].join(' ')} --help`,
  noOptionSummary: (flag: string): string => `Die Option „${flag}“ hat keine Kurzbeschreibung.`,
  helpAlone: (flag: string, path: readonly string[]): string =>
    `Die Option „${flag}“ nimmt keine weiteren Argumente an. Hilfe: ${['ykwallet', ...path].join(' ')} --help`,
};

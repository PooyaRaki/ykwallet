import type { Messages } from '#src/modules/btc/balance/locales/messages.types.ts';

/** The German text of `ykwallet btc balance`. */
export const DE: Messages = {
  usage: 'Aufruf: ykwallet btc balance',
  help:
    'Aufruf: ykwallet btc balance\n' +
    '\n' +
    'Gibt die Bitcoin-Adresse des YubiKeys, ihr bestätigtes und unbestätigtes Guthaben und ihre nicht ausgegebenen\n' +
    'Outputs aus, die größten zuerst, wie der Esplora-Server von bitcoin.network sie meldet. Es wird keine PIN\n' +
    'abgefragt. Nur im Online-Modus.\n' +
    '\n' +
    'Optionen:\n' +
    '  -h, --help   Diese Hilfe anzeigen',
  noArguments: (usage: string): string => `ykwallet btc balance nimmt keine Argumente an. ${usage}`,
  balance: (confirmed: string, unconfirmed: string): string =>
    `Guthaben  ${confirmed} BTC  (${unconfirmed} unbestätigt)`,
  output: (amount: string, outpoint: string, isUnconfirmed: boolean): string =>
    `${amount}  ${outpoint}${isUnconfirmed ? '  [unbestätigt]' : ''}`,
  noOutputs: 'Keine nicht ausgegebenen Outputs',
  summary: 'Bitcoin-Guthaben und nicht ausgegebene Outputs eines YubiKeys ausgeben (online)',
};

import { localize } from '#src/shared/i18n/localize.ts';

/** The English text of `ykwallet btc balance`: the reference every other locale follows. */
const EN = {
  /** Usage line. */
  usage: 'Usage: ykwallet btc balance',
  /** Help of `ykwallet btc balance --help`: the usage line, what the command does and its options. */
  help:
    'Usage: ykwallet btc balance\n' +
    '\n' +
    "Prints the YubiKey's Bitcoin address, its confirmed and unconfirmed balance, and its unspent outputs, largest\n" +
    'first, as the Esplora server of bitcoin.network reports them. No PIN is asked. Online mode only.\n' +
    '\n' +
    'Options:\n' +
    '  -h, --help   Show this help',
  /** Arguments were given; the usage line follows. */
  noArguments: (usage: string): string => `ykwallet btc balance takes no arguments. ${usage}`,
  /** The balance line: the confirmed BTC, then the unconfirmed BTC. */
  balance: (confirmed: string, unconfirmed: string): string =>
    `Balance  ${confirmed} BTC  (${unconfirmed} unconfirmed)`,
  /** One unspent output: its BTC, its outpoint (`txid:vout`), and whether it is unconfirmed. */
  output: (amount: string, outpoint: string, isUnconfirmed: boolean): string =>
    `${amount}  ${outpoint}${isUnconfirmed ? '  [unconfirmed]' : ''}`,
  /** The address holds nothing. */
  noOutputs: 'No unspent outputs',
  /** One line on `ykwallet btc balance`, for the overview. */
  summary: 'Print the Bitcoin balance and unspent outputs of a YubiKey (online)',
};

/** The German text of `ykwallet btc balance`. */
const DE: typeof EN = {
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

/** The text of `ykwallet btc balance`, in the locale of the environment. */
export const BTC_BALANCE_MESSAGES: typeof EN = localize<typeof EN>({ en: EN, de: DE });

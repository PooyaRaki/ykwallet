/** The English text of `ykwallet btc balance`: the reference every other locale follows. */
export const EN = {
  /** Usage line. */
  usage: 'Usage: ykwallet btc balance',
  /** Help of `ykwallet btc balance --help`: the usage line, what the command does and its options. */
  help:
    'Usage: ykwallet btc balance\n' +
    '\n' +
    "Prints the YubiKey's Bitcoin address, its confirmed and unconfirmed balance, and its unspent outputs, largest\n" +
    'first, as the Esplora server of bitcoin.network reports them. The PIN is asked only to unlock\n' +
    'a saved configuration. Online mode only.\n' +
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

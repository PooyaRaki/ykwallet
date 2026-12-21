import { localize } from '#src/shared/i18n/localize.ts';

/** The English text of `ykwallet btc send`: the reference every other locale follows. */
const EN = {
  /** Usage line. */
  usage: 'Usage: ykwallet btc send <address> <amount|max> [--fee-rate <sat/vB>]',
  /** Help of `ykwallet btc send --help`: the usage line, what the command does and its options. */
  help:
    'Usage: ykwallet btc send <address> <amount|max> [--fee-rate <sat/vB>]\n' +
    '\n' +
    "Sends bitcoin from the YubiKey's address. The amount is in BTC (such as 0.015), or max for everything confirmed\n" +
    'minus the fee. Only confirmed outputs are spent, change returns to the same address, and the transaction signals\n' +
    'replace-by-fee. The payment is shown before anything is signed and is sent only on y. One user PIN, then one\n' +
    'touch per input. Online mode only.\n' +
    '\n' +
    'Options:\n' +
    "  --fee-rate <sat/vB>   Fee rate, at least 1 (default: the server's 3-block estimate)\n" +
    '  -h, --help            Show this help',
  /** Not exactly an address and an amount; the usage line follows. */
  twoArguments: (usage: string): string => `ykwallet btc send takes an address and an amount. ${usage}`,
  /** A `--fee-rate` that is not a number of at least 1. */
  feeRateFormat: '--fee-rate must be a number of sat/vB, at least 1, such as 4 or 2.5',
  /** Heading of the payment shown before signing. */
  confirmTitle: 'Payment',
  /** The recipient line: the full address. */
  toLine: (address: string): string => `To      ${address}`,
  /** The amount line, in BTC. */
  amountLine: (amount: string): string => `Amount  ${amount} BTC`,
  /** The fee line: satoshis, then the rate in sat/vB. */
  feeLine: (sats: string, rate: string): string => `Fee     ${sats} sat (${rate} sat/vB)`,
  /** The change line, in BTC: it returns to the wallet's own address. */
  changeLine: (amount: string): string => `Change  ${amount} BTC back to this YubiKey's address`,
  /** The change line when there is no change. */
  noChangeLine: 'Change  none',
  /** The inputs line: how many outputs are spent, each needing a touch. */
  inputsLine: (count: number): string => `Inputs  ${count} (one touch each)`,
  /** The question before signing. */
  confirmQuestion: 'Sign and send this payment?',
  /** The user did not answer yes. */
  aborted: 'Nothing was signed or sent',
  /** One line on each option, for Tab completion. */
  options: {
    'fee-rate': "Fee rate in sat/vB, at least 1 (default: the server's 3-block estimate)",
  },
  /** One line on `ykwallet btc send`, for the overview. */
  summary: 'Send bitcoin from a YubiKey (online)',
};

/** The German text of `ykwallet btc send`. */
const DE: typeof EN = {
  usage: 'Aufruf: ykwallet btc send <Adresse> <Betrag|max> [--fee-rate <sat/vB>]',
  help:
    'Aufruf: ykwallet btc send <Adresse> <Betrag|max> [--fee-rate <sat/vB>]\n' +
    '\n' +
    'Sendet Bitcoin von der Adresse des YubiKeys. Der Betrag ist in BTC mit Dezimalpunkt anzugeben (etwa 0.015), oder\n' +
    'max für alles Bestätigte abzüglich der Gebühr. Nur bestätigte Outputs werden ausgegeben, das Wechselgeld geht an\n' +
    'dieselbe Adresse zurück, und die Transaktion signalisiert Replace-by-Fee. Die Zahlung wird angezeigt, bevor etwas\n' +
    'signiert wird, und nur bei y gesendet. Einmal die Benutzer-PIN, dann eine Berührung pro Input. Nur im\n' +
    'Online-Modus.\n' +
    '\n' +
    'Optionen:\n' +
    '  --fee-rate <sat/vB>   Gebührenrate, mindestens 1 (Standard: die 3-Block-Schätzung des Servers)\n' +
    '  -h, --help            Diese Hilfe anzeigen',
  twoArguments: (usage: string): string => `ykwallet btc send erwartet eine Adresse und einen Betrag. ${usage}`,
  feeRateFormat: '--fee-rate muss eine Zahl in sat/vB mit Dezimalpunkt sein, mindestens 1, etwa 4 oder 2.5',
  confirmTitle: 'Zahlung',
  toLine: (address: string): string => `An           ${address}`,
  amountLine: (amount: string): string => `Betrag       ${amount} BTC`,
  feeLine: (sats: string, rate: string): string => `Gebühr       ${sats} sat (${rate} sat/vB)`,
  changeLine: (amount: string): string => `Wechselgeld  ${amount} BTC zurück an die Adresse dieses YubiKeys`,
  noChangeLine: 'Wechselgeld  keines',
  inputsLine: (count: number): string => `Inputs       ${count} (je eine Berührung)`,
  confirmQuestion: 'Diese Zahlung signieren und senden?',
  aborted: 'Es wurde nichts signiert oder gesendet',
  options: {
    'fee-rate': 'Gebührenrate in sat/vB, mindestens 1 (Standard: die 3-Block-Schätzung des Servers)',
  },
  summary: 'Bitcoin von einem YubiKey senden (online)',
};

/** The text of `ykwallet btc send`, in the locale of the environment. */
export const BTC_SEND_MESSAGES: typeof EN = localize<typeof EN>({ en: EN, de: DE });

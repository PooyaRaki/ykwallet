/** The English text of `ykwallet btc send`: the reference every other locale follows. */
export const EN = {
  /** Usage line. */
  usage: 'Usage: ykwallet btc send <address> <amount|max> [--fee-rate <sat/vB>]',
  /** Help of `ykwallet btc send --help`: the usage line, what the command does and its options. */
  help:
    'Usage: ykwallet btc send <address> <amount|max> [--fee-rate <sat/vB>]\n' +
    '\n' +
    "Sends bitcoin from the YubiKey's address. The amount is in BTC (such as 0.015), or max for everything confirmed\n" +
    'minus the fee. Only confirmed outputs are spent, change returns to the same address, and the transaction signals\n' +
    'replace-by-fee. The payment is shown before anything is signed and is sent only on y. The user PIN is asked\n' +
    'first, and again after that y; then comes one touch per input.\n' +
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
  /** The server's fee estimate is above the ceiling: the estimate, then the ceiling, in sat/vB. */
  estimateTooHigh: (estimate: string, maximum: string): string =>
    `The server estimates a fee rate of ${estimate} sat/vB, above the ${maximum} sat/vB ykwallet accepts by itself. ` +
    'Check the current rate at a source you trust and give it with --fee-rate',
  /** Shown with the payment on signet: the card has the same key on mainnet. */
  signetWarning:
    'This key also controls your mainnet address, and a dishonest signet server could get a signature that spends the ' +
    'bitcoin there. For signet, use a card with its own seed phrase',
  /** Progress line while the spent outputs are checked: how many there are. */
  checkingOutputs: (count: number): string => `Checking the outputs to spend (${count})…`,
  /** Shown before the broadcast, so the transaction id is on the screen however it ends; the id follows. */
  sending: (txid: string): string =>
    `Sending the payment. If this is interrupted, look up ${txid} in a block explorer before you send it again`,
  /** Shown when the broadcast fails after signing; the transaction id follows. */
  maybeSent: (txid: string): string =>
    `The payment is signed and may have reached the server, so it may still go through. Look up ${txid} in a block ` +
    'explorer. If it is there, do not send it again. If it is still missing after an hour, do not just send it again ' +
    'either: both payments could go through. First send all your bitcoin to your own address (ykwallet btc send ' +
    '<your address> max) and wait until that is confirmed. Then pay again, but only if the first payment is still missing',
  /** The server answered the broadcast with a refusal: its answer, then the transaction id. */
  broadcastRefused: (reason: string, txid: string): string =>
    `The server refused the payment: ${reason}. It may still hold it, so look up ${txid} in a block explorer before ` +
    'you send it again',
  /** One line on each option, for Tab completion. */
  options: {
    'fee-rate': "Fee rate in sat/vB, at least 1 (default: the server's 3-block estimate)",
  },
  /** One line on `ykwallet btc send`, for the overview. */
  summary: 'Send bitcoin from a YubiKey',
};

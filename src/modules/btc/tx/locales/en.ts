/** The English text of Bitcoin transactions: the reference every other locale follows. */
export const EN = {
  /** Names the Bitcoin network a command works on, as its first line; the network follows. */
  networkNotice: (network: string): string => `Bitcoin network: ${network}`,
  /** Names the Bitcoin server a command contacts, below the network; its host (and port, if any) follows. */
  serverNotice: (host: string): string => `Bitcoin server: ${host}`,
  /** An amount that is not a plain decimal number of BTC. */
  amountFormat: 'The amount must be in BTC with at most 8 decimals, such as 0.015',
  /** An amount of zero or less. */
  amountNotPositive: 'The amount must be more than 0',
  /** An amount above 21 million BTC. */
  amountTooLarge: 'The amount must be at most 21000000 BTC',
  /** An amount under the dust limit; the limit in BTC follows. */
  belowDust: (minimum: string): string => `The amount must be at least ${minimum} BTC, or nodes will not relay it`,
  /** A fee rate below 1 sat/vB or not a number. */
  feeRateTooLow: 'The fee rate must be a number of sat/vB, at least 1',
  /** An address of the other network; the configured network follows. */
  wrongNetwork: (network: string): string => `That address is not a ${network} address. Check the address`,
  /** Text that is no Bitcoin address, or a mistyped one (the checksum fails). */
  invalidAddress: 'That is not a valid Bitcoin address: check it for a typo',
  /** Not enough confirmed bitcoin: what can be spent, then what the payment needs, both in BTC. */
  insufficientFunds: (available: string, needed: string): string =>
    `Not enough confirmed bitcoin: ${available} BTC can be spent, and this payment needs ${needed} BTC with its fee`,
  /** Sending everything leaves nothing once the fee is paid. */
  noFundsAfterFee: 'After the fee, nothing worth sending is left of the confirmed bitcoin',
  /** A signature does not verify against the key and the transaction. */
  signatureMismatch: 'A signature from the YubiKey does not match the transaction: nothing was sent',
  /** An output the server lists differs from its transaction; the output (`txid:index`) follows. */
  outputMismatch: (outpoint: string): string =>
    `The output ${outpoint} the Esplora server lists does not match the transaction that made it: nothing was signed`,
  /** The signed transaction pays another fee, or is larger, than planned. */
  feeMismatch: 'The signed transaction does not match the planned fee: nothing was sent',
  /** The fee is a large share of the amount: the fee, then the amount, in BTC. */
  feeShareWarning: (fee: string, amount: string): string =>
    `The fee of ${fee} BTC is more than 10% of the ${amount} BTC sent`,
  /** The fee rate is far above the fastest estimate: the rate, then the estimate, in sat/vB. */
  feeRateWarning: (rate: string, fastest: string): string =>
    `The fee rate of ${rate} sat/vB is more than twice the fastest estimate (${fastest} sat/vB)`,
};

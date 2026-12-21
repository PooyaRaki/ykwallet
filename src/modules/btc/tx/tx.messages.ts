import { localize } from '#src/shared/i18n/localize.ts';

/** The English text of Bitcoin transactions: the reference every other locale follows. */
const EN = {
  /** Names the Bitcoin network a command works on, as its first line; the network follows. */
  networkNotice: (network: string): string => `Bitcoin network: ${network}`,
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
  wrongNetwork: (network: string): string =>
    `That address is not a ${network} address. Check the address, or the bitcoin.network setting`,
  /** Text that is no Bitcoin address, or a mistyped one (the checksum fails). */
  invalidAddress: 'That is not a valid Bitcoin address: check it for a typo',
  /** Not enough confirmed bitcoin: what can be spent, then what the payment needs, both in BTC. */
  insufficientFunds: (available: string, needed: string): string =>
    `Not enough confirmed bitcoin: ${available} BTC can be spent, and this payment needs ${needed} BTC with its fee`,
  /** Sending everything leaves nothing once the fee is paid. */
  noFundsAfterFee: 'After the fee, nothing worth sending is left of the confirmed bitcoin',
  /** A signature does not verify against the key and the transaction. */
  signatureMismatch: 'A signature from the YubiKey does not match the transaction: nothing was sent',
  /** The signed transaction pays another fee, or is larger, than planned. */
  feeMismatch: 'The signed transaction does not match the planned fee: nothing was sent',
  /** The fee is a large share of the amount: the fee, then the amount, in BTC. */
  feeShareWarning: (fee: string, amount: string): string =>
    `The fee of ${fee} BTC is more than 10% of the ${amount} BTC sent`,
  /** The fee rate is far above the fastest estimate: the rate, then the estimate, in sat/vB. */
  feeRateWarning: (rate: string, fastest: string): string =>
    `The fee rate of ${rate} sat/vB is more than twice the fastest estimate (${fastest} sat/vB)`,
};

/** The German text of Bitcoin transactions. */
const DE: typeof EN = {
  networkNotice: (network: string): string => `Bitcoin-Netzwerk: ${network}`,
  amountFormat: 'Der Betrag muss in BTC mit Dezimalpunkt und höchstens 8 Nachkommastellen angegeben sein, etwa 0.015',
  amountNotPositive: 'Der Betrag muss größer als 0 sein',
  amountTooLarge: 'Der Betrag darf höchstens 21000000 BTC sein',
  belowDust: (minimum: string): string =>
    `Der Betrag muss mindestens ${minimum} BTC sein, sonst leiten die Nodes ihn nicht weiter`,
  feeRateTooLow: 'Die Gebührenrate muss eine Zahl in sat/vB sein, mindestens 1',
  wrongNetwork: (network: string): string =>
    `Diese Adresse ist keine ${network}-Adresse. Prüfen Sie die Adresse oder die Einstellung bitcoin.network`,
  invalidAddress: 'Das ist keine gültige Bitcoin-Adresse: Prüfen Sie sie auf Tippfehler',
  insufficientFunds: (available: string, needed: string): string =>
    `Nicht genug bestätigte Bitcoin: ${available} BTC sind verfügbar, und diese Zahlung braucht samt Gebühr ${needed} BTC`,
  noFundsAfterFee: 'Nach Abzug der Gebühr bleibt von den bestätigten Bitcoin nichts Sendenswertes übrig',
  signatureMismatch: 'Eine Signatur des YubiKeys passt nicht zur Transaktion: Es wurde nichts gesendet',
  feeMismatch: 'Die signierte Transaktion entspricht nicht der geplanten Gebühr: Es wurde nichts gesendet',
  feeShareWarning: (fee: string, amount: string): string =>
    `Die Gebühr von ${fee} BTC beträgt mehr als 10 % der gesendeten ${amount} BTC`,
  feeRateWarning: (rate: string, fastest: string): string =>
    `Die Gebührenrate von ${rate} sat/vB ist mehr als doppelt so hoch wie die schnellste Schätzung (${fastest} sat/vB)`,
};

/** The text of Bitcoin transactions, in the locale of the environment. */
export const BTC_TX_MESSAGES: typeof EN = localize<typeof EN>({ en: EN, de: DE });

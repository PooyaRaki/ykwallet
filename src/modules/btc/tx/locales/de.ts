/** The German text of Bitcoin transactions. */
export const DE = {
  networkNotice: (network: string): string => `Bitcoin-Netzwerk: ${network}`,
  serverNotice: (host: string): string => `Bitcoin-Server: ${host}`,
  amountFormat: 'Der Betrag muss in BTC mit Dezimalpunkt und höchstens 8 Nachkommastellen angegeben sein, etwa 0.015',
  amountNotPositive: 'Der Betrag muss größer als 0 sein',
  amountTooLarge: 'Der Betrag darf höchstens 21000000 BTC sein',
  belowDust: (minimum: string): string =>
    `Der Betrag muss mindestens ${minimum} BTC sein, sonst leiten die Nodes ihn nicht weiter`,
  feeRateTooLow: 'Die Gebührenrate muss eine Zahl in sat/vB sein, mindestens 1',
  wrongNetwork: (network: string): string => `Diese Adresse ist keine ${network}-Adresse. Prüfen Sie die Adresse`,
  invalidAddress: 'Das ist keine gültige Bitcoin-Adresse: Prüfen Sie sie auf Tippfehler',
  insufficientFunds: (available: string, needed: string): string =>
    `Nicht genug bestätigte Bitcoin: ${available} BTC sind verfügbar, und diese Zahlung braucht samt Gebühr ${needed} BTC`,
  noFundsAfterFee: 'Nach Abzug der Gebühr bleibt von den bestätigten Bitcoin nichts Sendenswertes übrig',
  signatureMismatch: 'Eine Signatur des YubiKeys passt nicht zur Transaktion: Es wurde nichts gesendet',
  outputMismatch: (outpoint: string): string =>
    `Der Output ${outpoint} aus der Liste des Esplora-Servers passt nicht zu der Transaktion, aus der er stammt: Es wurde nichts signiert`,
  feeMismatch: 'Die signierte Transaktion entspricht nicht der geplanten Gebühr: Es wurde nichts gesendet',
  feeShareWarning: (fee: string, amount: string): string =>
    `Die Gebühr von ${fee} BTC beträgt mehr als 10 % der gesendeten ${amount} BTC`,
  feeRateWarning: (rate: string, fastest: string): string =>
    `Die Gebührenrate von ${rate} sat/vB ist mehr als doppelt so hoch wie die schnellste Schätzung (${fastest} sat/vB)`,
};

import type { Messages } from '#src/modules/safe/sign/builder/locales/messages.types.ts';

/** The German text of the transaction builder of `ykwallet safe sign`. */
export const DE: Messages = {
  methodTitle: 'Wie möchten Sie die Transaktion angeben?',
  methods: [
    'Per safeTxHash vom Transaction Service abrufen (Online-Modus)',
    'Die Felder einzeln eingeben',
    'Ein Formular ausfüllen und sich mit den Pfeiltasten zwischen den Feldern bewegen',
  ],
  methodPrompt: (count: number): string => `Auswählen [1-${count}]: `,
  methodLabel: 'Auswahl',
  noMethod: 'Es wurde nicht ausgewählt, wie die Transaktion angegeben wird',
  formTitle: 'Safe-Transaktion',
  formDone: 'Prüfen und signieren',
  addressHint: '0x und 40 Hex-Ziffern',
  chainIdHint: 'dezimal, z. B. 1 für Ethereum',
  safeVersionHint: 'in Safe{Wallet} in den Einstellungen zu finden',
  valueHint: 'Wei, dezimal',
  dataHint: 'Hex mit Präfix 0x, 0x für keine',
  operationHint: '0 CALL oder 1 DELEGATECALL',
  decimalHint: 'dezimal',
  hashHint: '0x und 64 Hex-Ziffern, aus der Transaktion in Safe{Wallet}',
};

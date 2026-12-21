import { localize } from '#src/shared/i18n/localize.ts';

/** The English text of the transaction builder of `ykwallet safe sign`: the reference every other locale follows. */
const EN = {
  /** Heading of the choice of how to give the transaction. */
  methodTitle: 'How do you want to give the transaction?',
  /** The choices, in the order of `BUILD_METHOD`. */
  methods: [
    'Fetch it from the Transaction Service by its safeTxHash (online mode)',
    'Enter its fields one by one',
    'Fill in a form, moving between the fields with the arrow keys',
  ],
  /** The choice prompt; the number of choices follows. */
  methodPrompt: (count: number): string => `Choose [1-${count}]: `,
  /** Name of the choice, in errors about it. */
  methodLabel: 'Choice',
  /** No choice was made. */
  noMethod: 'No way to give the transaction was chosen',
  /** Heading of the form. */
  formTitle: 'Safe transaction',
  /** The form's finishing row. */
  formDone: 'Review and sign',
  /** The format of an address field. */
  addressHint: '0x and 40 hex digits',
  /** The format of the chain id. */
  chainIdHint: 'decimal, e.g. 1 for Ethereum',
  /** The format of the Safe version. */
  safeVersionHint: 'shown in Safe{Wallet} under Settings',
  /** The format of the value. */
  valueHint: 'wei, in decimal',
  /** The format of the calldata. */
  dataHint: '0x-prefixed hex, 0x for none',
  /** The format of the operation. */
  operationHint: '0 CALL or 1 DELEGATECALL',
  /** The format of a decimal number field (the gas fields, the nonce). */
  decimalHint: 'decimal',
  /** The format of the safeTxHash. */
  hashHint: '0x and 64 hex digits, from the transaction in Safe{Wallet}',
};

/** The German text of the transaction builder of `ykwallet safe sign`. */
const DE: typeof EN = {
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

/** The text of the transaction builder of `ykwallet safe sign`, in the locale of the environment. */
export const BUILDER_MESSAGES: typeof EN = localize<typeof EN>({ en: EN, de: DE });

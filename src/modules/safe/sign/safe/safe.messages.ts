import { localize } from '#src/shared/i18n/localize.ts';
import { MAX_MULTISEND_TRANSACTIONS, MAX_TRANSACTION_JSON_BYTES } from '#src/modules/safe/sign/safe/safe.constants.ts';

/** The English text of the Safe transaction: the reference every other locale follows. */
const EN = {
  /** Title of the transaction review. */
  transactionTitle: 'Safe transaction to sign (check every line)',
  /** Labels of the review fields; the Safe's own field names (safeTxGas, gasPrice, ...) are shown as they are. */
  field: {
    chain: 'Chain',
    safe: 'Safe',
    nonce: 'Nonce',
    to: 'To',
    value: 'Value',
    operation: 'Operation',
    data: 'Data',
    call: 'Call',
    dataHex: 'Data (hex)',
    signer: 'Signer',
  },
  /** Shown for any chain id without a name. */
  unknownChain: 'unknown chain',
  /** Unit shown for values on a chain without a known currency. */
  unknownCurrency: 'native units',
  /** The Safe version after its address. */
  safeVersion: (version: string): string => `Safe ${version}`,
  /** A length of calldata in bytes. */
  byteCount: (count: number): string => `${count} bytes`,
  /** The tail of a shortened hex dump: how many bytes in the middle are left out. */
  bytesNotShown: (count: number): string => `${count} bytes not shown`,
  /** The call of a transaction without calldata. */
  noCall: 'none (no calldata)',
  /** A MultiSend batch: how many transactions, then which MultiSend runs them. */
  multiSendCall: (count: number, label: string): string => `MultiSend with ${count} transactions (${label})`,
  /** One transaction of a batch: its operation, target, value and data length in bytes. */
  innerTransaction: (operation: string, target: string, value: string, dataBytes: number): string =>
    `${operation} to ${target}, value ${value}, data ${dataBytes} bytes`,
  /** Calldata that could not be decoded: the selector note (possibly empty), then why. */
  unknownCall: (selectorNote: string, reason: string): string => `unknown${selectorNote}: ${reason}`,
  /** The selector of undecoded calldata, after `unknown`. */
  selectorNote: (selector: string): string => ` (selector ${selector})`,
  /**
   * Shown after an inner MultiSend target encoded as the zero address when the MultiSend is a 1.5.0 one: only those
   * replace it with `address()`, which under the DELEGATECALL is the Safe itself.
   */
  selfTargetNote: '(encoded as 0x0 = the Safe itself)',
  /** Shown after an inner target of the zero address when the MultiSend (before 1.5.0) calls that address as it is. */
  zeroTargetNote: '(the zero address: this MultiSend does not send it to the Safe)',
  /** Why calldata is shorter than a selector. */
  calldataTooShort: 'calldata is shorter than a function selector',
  /** Why calldata of a selector this tool does not know is not decoded. */
  unknownSelector: 'unknown function selector',
  /** Why arguments that do not round-trip are not decoded. */
  nonCanonicalArguments: 'arguments are not a canonical ABI encoding for this selector',
  /** Why `multiSend` calldata is not expanded when the Safe does not DELEGATECALL a published MultiSend with it. */
  multiSendNotRun: 'multiSend only runs as the Safe through a DELEGATECALL to a canonical MultiSend',
  /** Shown instead of the warnings when there are none. */
  noWarnings: 'Warnings: none',
  /** Prefix of each rendered warning, after its emoji. */
  warningPrefix: 'WARNING: ',
  /** What each Safe configuration change does, by function name. */
  configChange: new Map([
    ['addOwnerWithThreshold', 'adds a Safe owner and changes the threshold'],
    ['removeOwner', 'removes a Safe owner and changes the threshold'],
    ['swapOwner', 'replaces a Safe owner'],
    ['changeThreshold', 'changes the Safe threshold'],
    ['enableModule', 'enables a Safe module, which can execute any transaction without the owners'],
    ['disableModule', 'disables a Safe module'],
    ['setGuard', 'sets the Safe guard, which can block every future transaction'],
    ['setModuleGuard', 'sets the Safe module guard, which can block or allow every future module transaction'],
    ['setFallbackHandler', 'sets the Safe fallback handler, which handles any call the Safe does not know'],
  ]),
  /** A Safe configuration change: the function name, then what it does. */
  configChangeWarning: (name: string, effect: string): string => `Safe configuration change: ${name} ${effect}`,
  /** An `approve` of an unlimited or excessive amount: the spender, the amount and the token. */
  unlimitedApproval: (spender: string, amount: bigint, token: string): string =>
    `Unlimited/excessive approval: ${spender} may spend ${amount} units of ${token}`,
  /** A warning about one transaction of a batch: its number, then the warning. */
  innerWarning: (number: number, warning: string): string => `MultiSend #${number}: ${warning}`,
  /** Calldata this tool cannot show; the selector, or `none`, follows. */
  unknownCalldata: (selector: string): string =>
    `Unknown calldata (selector ${selector}): this tool cannot show what the call does`,
  /** Stands for a missing selector. */
  noSelector: 'none',
  /** A transaction to the Safe itself. */
  selfCall: 'The transaction calls the Safe itself (a Safe configuration change)',
  /** A refund paid at a gas price; the price follows. */
  gasPriceWarning: (gasPrice: bigint): string =>
    `Nonzero gasPrice (${gasPrice}): the Safe pays the executor a gas refund, which can drain funds`,
  /** A refund paid in a token; the token follows. */
  gasTokenWarning: (token: string): string => `Non-zero gasToken ${token}: the gas refund is paid in this token`,
  /** A refund paid to another address; the address follows. */
  refundReceiverWarning: (receiver: string): string =>
    `Non-zero refundReceiver ${receiver}: the gas refund goes to this address instead of the executor`,
  /** A DELEGATECALL to anything but a published MultiSend; the target follows. */
  delegateCallTarget: (to: string): string =>
    `DELEGATECALL to ${to} refused: only the canonical Safe MultiSend and MultiSendCallOnly contracts may be ` +
    "DELEGATECALLed, because the target's code runs as the Safe and can take it over",
  /** A DELEGATECALL to a MultiSend whose calldata is not a multiSend call; the target follows. */
  delegateCallData: (to: string): string =>
    `DELEGATECALL to ${to} refused: its calldata is not a canonical multiSend call`,
  /** A DELEGATECALL inside a batch: its number, then its target. */
  innerDelegateCall: (number: number, to: string): string =>
    `MultiSend #${number} is a DELEGATECALL to ${to}; refused, because its code would run as the Safe`,
  /** A MultiSend payload that does not split into packed transactions. */
  malformedMultiSend: 'Malformed MultiSend payload',
  /** A MultiSend payload with too many transactions. */
  tooManyTransactions: `MultiSend payload has more than ${MAX_MULTISEND_TRANSACTIONS} transactions`,
  /** A transaction JSON over the size limit. */
  jsonTooLarge: `Transaction JSON is larger than ${MAX_TRANSACTION_JSON_BYTES} bytes`,
  /** A transaction that is not JSON. */
  invalidJson: 'Transaction is not valid JSON',
  /** A key that appears twice in one JSON object; the key follows. */
  duplicateKey: (key: string): string => `Duplicate key in transaction JSON: ${key}`,
  /** A safeTxHash that differs from the computed one: the given hash, then the computed one. */
  hashMismatch: (given: string, computed: string): string =>
    `The safeTxHash in the transaction (${given}) does not match the hash computed from its fields (${computed}); ` +
    'refusing to sign',
};

/** The German text of the Safe transaction. */
const DE: typeof EN = {
  transactionTitle: 'Zu signierende Safe-Transaktion (prüfen Sie jede Zeile)',
  field: {
    chain: 'Chain',
    safe: 'Safe',
    nonce: 'Nonce',
    to: 'An',
    value: 'Wert',
    operation: 'Operation',
    data: 'Daten',
    call: 'Aufruf',
    dataHex: 'Daten (hex)',
    signer: 'Signer',
  },
  unknownChain: 'unbekannte Chain',
  unknownCurrency: 'native Einheiten',
  safeVersion: (version: string): string => `Safe ${version}`,
  byteCount: (count: number): string => `${count} Bytes`,
  bytesNotShown: (count: number): string => `${count} Bytes nicht angezeigt`,
  noCall: 'keiner (keine Calldata)',
  multiSendCall: (count: number, label: string): string => `MultiSend mit ${count} Transaktionen (${label})`,
  innerTransaction: (operation: string, target: string, value: string, dataBytes: number): string =>
    `${operation} an ${target}, Wert ${value}, Daten ${dataBytes} Bytes`,
  unknownCall: (selectorNote: string, reason: string): string => `unbekannt${selectorNote}: ${reason}`,
  selectorNote: (selector: string): string => ` (Selektor ${selector})`,
  selfTargetNote: '(als 0x0 kodiert = der Safe selbst)',
  zeroTargetNote: '(die Nulladresse: Dieser MultiSend leitet sie nicht an den Safe um)',
  calldataTooShort: 'die Calldata ist kürzer als ein Funktionsselektor',
  unknownSelector: 'unbekannter Funktionsselektor',
  nonCanonicalArguments: 'die Argumente sind keine kanonische ABI-Kodierung für diesen Selektor',
  multiSendNotRun: 'multiSend läuft nur durch einen DELEGATECALL an einen kanonischen MultiSend als der Safe',
  noWarnings: 'Warnungen: keine',
  warningPrefix: 'WARNUNG: ',
  configChange: new Map([
    ['addOwnerWithThreshold', 'fügt einen Safe-Eigentümer hinzu und ändert den Schwellenwert'],
    ['removeOwner', 'entfernt einen Safe-Eigentümer und ändert den Schwellenwert'],
    ['swapOwner', 'ersetzt einen Safe-Eigentümer'],
    ['changeThreshold', 'ändert den Schwellenwert des Safe'],
    ['enableModule', 'aktiviert ein Safe-Modul, das jede Transaktion ohne die Eigentümer ausführen kann'],
    ['disableModule', 'deaktiviert ein Safe-Modul'],
    ['setGuard', 'setzt den Safe-Guard, der jede künftige Transaktion blockieren kann'],
    [
      'setModuleGuard',
      'setzt den Modul-Guard des Safe, der jede künftige Modul-Transaktion blockieren oder erlauben kann',
    ],
    ['setFallbackHandler', 'setzt den Fallback-Handler des Safe, der jeden dem Safe unbekannten Aufruf verarbeitet'],
  ]),
  configChangeWarning: (name: string, effect: string): string => `Änderung der Safe-Konfiguration: ${name} ${effect}`,
  unlimitedApproval: (spender: string, amount: bigint, token: string): string =>
    `Unbegrenzte/überhöhte Freigabe: ${spender} darf ${amount} Einheiten von ${token} ausgeben`,
  innerWarning: (number: number, warning: string): string => `MultiSend #${number}: ${warning}`,
  unknownCalldata: (selector: string): string =>
    `Unbekannte Calldata (Selektor ${selector}): Dieses Werkzeug kann nicht zeigen, was der Aufruf bewirkt`,
  noSelector: 'keiner',
  selfCall: 'Die Transaktion ruft den Safe selbst auf (eine Änderung der Safe-Konfiguration)',
  gasPriceWarning: (gasPrice: bigint): string =>
    `gasPrice ist nicht null (${gasPrice}): Der Safe zahlt dem Ausführenden eine Gas-Erstattung, die das Guthaben aufzehren kann`,
  gasTokenWarning: (token: string): string =>
    `gasToken ist nicht null (${token}): Die Gas-Erstattung wird in diesem Token gezahlt`,
  refundReceiverWarning: (receiver: string): string =>
    `refundReceiver ist nicht null (${receiver}): Die Gas-Erstattung geht an diese Adresse statt an den Ausführenden`,
  delegateCallTarget: (to: string): string =>
    `DELEGATECALL an ${to} abgelehnt: Nur die kanonischen Safe-Verträge MultiSend und MultiSendCallOnly dürfen per ` +
    'DELEGATECALL aufgerufen werden, weil der Code des Ziels als der Safe läuft und ihn übernehmen kann',
  delegateCallData: (to: string): string =>
    `DELEGATECALL an ${to} abgelehnt: Seine Calldata ist kein kanonischer multiSend-Aufruf`,
  innerDelegateCall: (number: number, to: string): string =>
    `MultiSend #${number} ist ein DELEGATECALL an ${to}; abgelehnt, weil dessen Code als der Safe laufen würde`,
  malformedMultiSend: 'Fehlerhafte MultiSend-Nutzdaten',
  tooManyTransactions: `Die MultiSend-Nutzdaten enthalten mehr als ${MAX_MULTISEND_TRANSACTIONS} Transaktionen`,
  jsonTooLarge: `Das Transaktions-JSON ist größer als ${MAX_TRANSACTION_JSON_BYTES} Bytes`,
  invalidJson: 'Die Transaktion ist kein gültiges JSON',
  duplicateKey: (key: string): string => `Doppelter Schlüssel im Transaktions-JSON: ${key}`,
  hashMismatch: (given: string, computed: string): string =>
    `Der safeTxHash in der Transaktion (${given}) stimmt nicht mit dem aus ihren Feldern berechneten Hash (${computed}) ` +
    'überein; es wird nicht signiert',
};

/** The text of the Safe transaction, in the locale of the environment. */
export const SAFE_MESSAGES: typeof EN = localize<typeof EN>({ en: EN, de: DE });

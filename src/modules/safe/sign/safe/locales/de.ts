import type { Messages } from '#src/modules/safe/sign/safe/locales/messages.types.ts';
import { MAX_MULTISEND_TRANSACTIONS, MAX_TRANSACTION_JSON_BYTES } from '#src/modules/safe/sign/safe/safe.constants.ts';

/** The German text of the Safe transaction. */
export const DE: Messages = {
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

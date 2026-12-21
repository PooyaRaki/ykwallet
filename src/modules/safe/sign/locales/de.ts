import type { Messages } from '#src/modules/safe/sign/locales/messages.types.ts';

/** The German text of `ykwallet safe sign`. */
export const DE: Messages = {
  usage: "Aufruf: ykwallet safe sign ['<Safe-Tx-JSON>' | <safeTxHash> --chain-id <ID>] [Optionen]",
  help:
    "Aufruf: ykwallet safe sign ['<Safe-Tx-JSON>' | <safeTxHash> --chain-id <ID>] [Optionen]\n" +
    '\n' +
    'Zeigt eine Safe-Transaktion, lässt sie von Ihnen bestätigen und signiert ihren Hash mit dem OpenPGP-Schlüssel\n' +
    'eines YubiKeys.\n' +
    '\n' +
    'So geben Sie die Transaktion an:\n' +
    "  '<Safe-Tx-JSON>'               Das Transaktions-JSON (siehe docs/transaction-json.md). Funktioniert offline.\n" +
    '  <safeTxHash> --chain-id <ID>   Die ausstehende Transaktion vom Transaction Service abrufen (Online-Modus);\n' +
    '                                 sie wird abgelehnt, wenn sie nicht diesen safeTxHash ergibt.\n' +
    '  nichts                         Auswählen: per safeTxHash abrufen, die Felder einzeln eingeben oder ein\n' +
    '                                 Formular ausfüllen, in dem Sie sich mit den Pfeiltasten bewegen.\n' +
    '\n' +
    'Nach der Ausgabe der Signatur wird angeboten, sie zum Safe Queue Service hinzuzufügen (Online-Modus) oder dort\n' +
    'aufzuhören. Siehe ykwallet mode und docs/services.md.\n' +
    '\n' +
    'Optionen:\n' +
    '  --chain-id <ID>           Die Chain des Safe (nur beim Online-Ablauf)\n' +
    '  --signer 0x<Adresse>      Nur mit dem YubiKey signieren, dessen Schlüssel diese Adresse hat\n' +
    '  --i-accept-old-firmware   Auch mit Firmware signieren, deren Schlüssel auslesbar ist (EUCLEAK)\n' +
    '  -h, --help                Diese Hilfe anzeigen',
  oneTransaction: (usage: string): string =>
    `Höchstens ein Argument mit Transaktions-JSON oder safeTxHash erwartet. ${usage}`,
  noChainId: (usage: string): string => `Ein safeTxHash braucht --chain-id. ${usage}`,
  chainIdWithJson: (usage: string): string => `--chain-id ist nur mit einem safeTxHash zulässig. ${usage}`,
  pushQuestion: 'Die Signatur an den Safe Queue Service übermitteln? Nein beendet hier',
  pushed: (owner: string): string => `Signatur des Eigentümers ${owner} zum Queue Service hinzugefügt`,
  pushFailed: (reason: string, retry: string): string =>
    `Die Signatur konnte nicht zum Queue Service hinzugefügt werden: ${reason}. Erneut versuchen mit: ${retry}`,
  notPushed: (retry: string): string => `Nicht übermittelt. Später übermitteln mit: ${retry}`,
  pushCommand: (safeTxHash: string, signature: string): string => `ykwallet safe push ${safeTxHash} ${signature}`,
  confirmPrompt: 'Geben Sie "sign" ein, um diese Transaktion mit dem YubiKey zu signieren (alles andere bricht ab): ',
  confirmAnswer: 'sign',
  confirmLabel: 'Bestätigung',
  signingAborted: 'Signieren vom Benutzer abgebrochen',
  warningTitle: 'WARNUNG',
  oldFirmwareWarning:
    '--i-accept-old-firmware angegeben: Signieren mit Firmware, deren Schlüssel bei physischem Zugriff auslesbar ist',
  options: {
    signer: 'Nur mit dem YubiKey signieren, dessen Schlüssel diese Adresse hat',
    'chain-id': 'Die Chain des Safe (nur beim Online-Ablauf)',
    'i-accept-old-firmware': 'Auch mit Firmware signieren, deren Schlüssel auslesbar ist (EUCLEAK)',
  },
  summary: 'Eine Safe-Transaktion mit einem YubiKey signieren',
};

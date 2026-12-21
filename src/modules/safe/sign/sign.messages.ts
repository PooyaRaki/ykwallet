import { localize } from '#src/shared/i18n/localize.ts';

/** The English text of `ykwallet safe sign`: the reference every other locale follows. */
const EN = {
  /** Usage line: the two flows, offline from the transaction JSON and online from its hash. */
  usage: "Usage: ykwallet safe sign ['<safe-tx-json>' | <safeTxHash> --chain-id <id>] [options]",
  /** Help of `ykwallet safe sign --help`: the usage line, the two flows and the options. */
  help:
    "Usage: ykwallet safe sign ['<safe-tx-json>' | <safeTxHash> --chain-id <id>] [options]\n" +
    '\n' +
    'Shows a Safe transaction, asks you to confirm it, and signs its hash with the OpenPGP key of a YubiKey.\n' +
    '\n' +
    'Ways to give the transaction:\n' +
    "  '<safe-tx-json>'               The transaction JSON (see docs/transaction-json.md). Works offline.\n" +
    '  <safeTxHash> --chain-id <id>   Fetch the pending transaction from the Transaction Service (online\n' +
    '                                 mode); it is refused unless it hashes to that safeTxHash.\n' +
    '  nothing                        Choose: fetch it by its safeTxHash, enter its fields one by one, or\n' +
    '                                 fill in a form you move through with the arrow keys.\n' +
    '\n' +
    'After the signature is printed, it offers to add it to the Safe Queue Service (online mode), or to end\n' +
    'there. See ykwallet mode and docs/services.md.\n' +
    '\n' +
    'Options:\n' +
    '  --chain-id <id>           The chain of the Safe (online flow only)\n' +
    '  --signer 0x<address>      Sign only with the YubiKey whose key has this address\n' +
    '  --i-accept-old-firmware   Sign even with firmware whose key can be extracted (EUCLEAK)\n' +
    '  -h, --help                Show this help',
  /** No transaction, or more than one; the usage line follows. */
  oneTransaction: (usage: string): string => `Expected at most one transaction JSON or safeTxHash argument. ${usage}`,
  /** A safeTxHash without `--chain-id`; the usage line follows. */
  noChainId: (usage: string): string => `A safeTxHash needs --chain-id. ${usage}`,
  /** `--chain-id` with transaction JSON, which carries its own chain; the usage line follows. */
  chainIdWithJson: (usage: string): string => `--chain-id goes only with a safeTxHash. ${usage}`,
  /** Asked after the signature is printed; no ends the command. */
  pushQuestion: 'Push the signature to the Safe Queue Service? No ends here',
  /** The signature was added; the owner it is from follows. */
  pushed: (owner: string): string => `Signature of owner ${owner} added to the Queue Service`,
  /** The push failed; the reason and the command to retry follow. The signature is printed all the same. */
  pushFailed: (reason: string, retry: string): string =>
    `Could not add the signature to the Queue Service: ${reason}. Retry with: ${retry}`,
  /** The push was skipped (Ctrl+C, or an answer that is neither yes nor no); the command to push later follows. */
  notPushed: (retry: string): string => `Not pushed. Push it later with: ${retry}`,
  /** The command that pushes a signature by hand: the hash, then the signature. */
  pushCommand: (safeTxHash: string, signature: string): string => `ykwallet safe push ${safeTxHash} ${signature}`,
  /** Prompt for the explicit confirmation of the transaction; it names {@link EN.confirmAnswer}. */
  confirmPrompt: 'Type "sign" to sign this transaction with the YubiKey (anything else aborts): ',
  /** The only confirmation that proceeds to the PIN prompt; printable ASCII. */
  confirmAnswer: 'sign',
  /** Name of the confirmation, in errors about it. */
  confirmLabel: 'Confirmation',
  /** The confirmation was declined. */
  signingAborted: 'Signing aborted by user',
  /** Title of the danger box when `--i-accept-old-firmware` lets old firmware sign. */
  warningTitle: 'WARNING',
  /** Shown in a danger box when `--i-accept-old-firmware` lets a card with EUCLEAK-vulnerable firmware sign. */
  oldFirmwareWarning:
    '--i-accept-old-firmware given: signing with firmware whose key can be extracted with physical access',
  /** One line on each option, for Tab completion. */
  options: {
    signer: 'Sign only with the YubiKey whose key has this address',
    'chain-id': 'The chain of the Safe (online flow only)',
    'i-accept-old-firmware': 'Sign even with firmware whose key can be extracted (EUCLEAK)',
  },
  /** One line on `ykwallet safe sign`, for the overview. */
  summary: 'Sign a Safe transaction with a YubiKey',
};

/** The German text of `ykwallet safe sign`. */
const DE: typeof EN = {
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

/** The text of `ykwallet safe sign`, in the locale of the environment. */
export const SIGN_MESSAGES: typeof EN = localize<typeof EN>({ en: EN, de: DE });

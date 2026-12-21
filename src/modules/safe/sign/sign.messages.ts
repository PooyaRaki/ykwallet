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
  /** The chosen card is not the one whose DO 0103 holds the encrypted configuration's key; that card's serial follows. */
  signerNotConfigCard: (serial: string): string =>
    `This YubiKey does not hold the configuration key: sign with YubiKey ${serial}, or run ykwallet config decrypt first`,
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
  /** One line on `ykwallet safe sign`, for the overview. */
  summary: 'Sign a Safe transaction with a YubiKey',
};

/** The text of `ykwallet safe sign`, in the locale of the environment. */
export const SIGN_MESSAGES: typeof EN = localize<typeof EN>({ en: EN });

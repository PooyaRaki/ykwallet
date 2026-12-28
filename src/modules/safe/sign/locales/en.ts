/** The English text of `ykwallet safe sign`: the reference every other locale follows. */
export const EN = {
  /** Usage line: the two flows, from the transaction JSON and from its hash. */
  usage: "Usage: ykwallet safe sign ['<safe-tx-json>' | <safeTxHash> --chain-id <id>] [options]",
  /** Help of `ykwallet safe sign --help`: the usage line, the two flows and the options. */
  help:
    "Usage: ykwallet safe sign ['<safe-tx-json>' | <safeTxHash> --chain-id <id>] [options]\n" +
    '\n' +
    'Shows a Safe transaction, asks you to confirm it, and signs its hash with the OpenPGP key of a YubiKey.\n' +
    'The user PIN is asked first, and again once you confirm.\n' +
    '\n' +
    'Ways to give the transaction:\n' +
    "  '<safe-tx-json>'               The transaction JSON (see docs/transaction-json.md). Works offline.\n" +
    '  <safeTxHash> --chain-id <id>   Fetch the pending transaction from the Transaction Service; it is\n' +
    '                                 refused unless it hashes to that safeTxHash.\n' +
    '  nothing                        Choose: fetch it by its safeTxHash, enter its fields one by one, or\n' +
    '                                 fill in a form you move through with the arrow keys.\n' +
    '\n' +
    'If the Queue Service, when set, already holds your signature, that one is printed again.\n' +
    'After the signature is printed, it offers to add it to the Safe Queue Service, or to end there. See\n' +
    'docs/services.md.\n' +
    '\n' +
    'Options:\n' +
    '  --chain-id <id>           The chain of the Safe (with a safeTxHash only)\n' +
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
  /** Before the search for an earlier signature, which can take a while. */
  reuseCheck: 'Looking on the Queue Service for a signature you already gave...',
  /** The Queue Service was asked and holds no signature of this key. */
  reuseNotFound: 'The Queue Service holds no signature of yours for this transaction, so a new one is made.',
  /** The Queue Service holds a signature of this key, which is printed instead of a new one. */
  reused:
    'You already signed this transaction: this is the same signature, taken from the Queue Service. Nothing to push.',
  /** The search for an earlier signature failed; the reason follows. The signing goes on. */
  reuseUnknown: (reason: string): string =>
    `Could not check whether you already signed this transaction. If you did, a new signature will differ: ${reason}`,
  /** No Queue Service is set to look for an earlier signature on. */
  reuseNoService: 'Not checked whether you already signed this transaction: no Queue Service is set.',
  /** Prompt for the explicit confirmation of the transaction; it names {@link EN.confirmAnswer}. */
  confirmPrompt: 'Type "sign" to sign this transaction with the YubiKey (anything else aborts): ',
  /** The only confirmation that goes on to sign; printable ASCII. */
  confirmAnswer: 'sign',
  /** Name of the confirmation, in errors about it. */
  confirmLabel: 'Confirmation',
  /** The confirmation was declined. */
  signingAborted: 'Signing aborted by user',
  /** One line on each option, for Tab completion. */
  options: {
    signer: 'Sign only with the YubiKey whose key has this address',
    'chain-id': 'The chain of the Safe (with a safeTxHash only)',
    'i-accept-old-firmware': 'Sign even with firmware whose key can be extracted (EUCLEAK)',
  },
  /** One line on `ykwallet safe sign`, for the overview. */
  summary: 'Sign a Safe transaction with a YubiKey',
};

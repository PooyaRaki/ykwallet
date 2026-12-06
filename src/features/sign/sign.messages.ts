import { localize } from '#src/shared/i18n/localize.ts';

/** The English text of `yksafe sign`: the reference every other locale follows. */
const EN = {
  /** Usage line. */
  usage: "Usage: yksafe sign '<safe-tx-json>' [--signer 0x<address>] [--i-accept-old-firmware]",
  /** Help of `yksafe sign --help`: the usage line, what the command does and its options. */
  help:
    "Usage: yksafe sign '<safe-tx-json>' [--signer 0x<address>] [--i-accept-old-firmware]\n" +
    '\n' +
    'Shows a Safe transaction, asks you to confirm it, and signs its hash with the OpenPGP key of a YubiKey.\n' +
    '\n' +
    'Options:\n' +
    '  --signer 0x<address>      Sign only with the YubiKey whose key has this address\n' +
    '  --i-accept-old-firmware   Sign even with firmware whose key can be extracted (EUCLEAK)\n' +
    '  -h, --help                Show this help',
  /** An argument error from `parseArgs`, then the usage line. */
  badOption: (reason: string, usage: string): string => `${reason}. ${usage}`,
  /** No transaction JSON, or more than one; the usage line follows. */
  oneTransaction: (usage: string): string => `Expected exactly one transaction JSON argument. ${usage}`,
  /** Prompt for the user PIN. */
  pinPrompt: 'YubiKey user PIN: ',
  /** Name of the user PIN, in errors about it. */
  pinLabel: 'PIN',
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
  /** Starts the line of each card policy violation; the violation follows. */
  policyViolation: (violation: string): string => `Policy violation: ${violation}`,
  /** Refusal when the card falls short of the signing policy. */
  policyRefusal: 'The card does not meet the signing policy; refusing to sign',
  /** Added to the policy refusal when old firmware is the only gap. */
  oldFirmwareOverrideHint: ' (override with --i-accept-old-firmware)',
  /** Shown when the card waits for the touch that approves the signature. */
  touchRequest: 'Touch your YubiKey…',
  /** The card in the reader changed between the key choice and the signature; the reader name follows. */
  keyChanged: (readerName: string): string =>
    `The YubiKey in reader "${readerName}" is not the one selected (serial or address changed); refusing to sign`,
};

/** The text of `yksafe sign`, in the locale of the environment. */
export const SIGN_MESSAGES: typeof EN = localize<typeof EN>({ en: EN });

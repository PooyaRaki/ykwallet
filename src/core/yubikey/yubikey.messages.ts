import { localize } from '#src/shared/i18n/localize.ts';

/** The English text of the YubiKey device layer: the reference every other locale follows. */
const EN = {
  /** No YubiKey showed up in time. */
  notFound: 'No YubiKey found. Run: gpgconf --kill scdaemon',
  /** YubiKeys were found, but none could be read. */
  noUsable: 'No usable YubiKey found. If gpg is running, run: gpgconf --kill scdaemon',
  /** The reader of an open session went away; its name follows. */
  gone: (readerName: string): string => `The YubiKey in reader "${readerName}" is no longer connected`,
  /** Heading of the list of discovered keys. */
  discoveredTitle: 'Discovered YubiKeys',
  /** Heading of the key chosen by `--signer`. */
  usingTitle: 'Using YubiKey',
  /** A key that cannot be used; why follows. */
  unavailable: (reason: string): string => `unavailable: ${reason}`,
  /** A key whose signature slot holds no key, in the key list. */
  emptySlotLabel: 'empty signature slot',
  /** One usable key: its serial, then its firmware version. */
  keyDetails: (serial: string, firmware: string): string => `serial ${serial}  firmware ${firmware}`,
  /** No key matches `--signer`; the address follows. */
  signerNotFound: (signer: string): string => `No discovered YubiKey has the signer address ${signer}`,
  /** Refusal when two usable keys report the same serial or address. */
  duplicateIdentity: 'Two connected devices report the same serial or address; refusing (possible counterfeit device)',
  /** Asked when only one key is usable. */
  singleKeyPrompt: (hint: string): string => `Use this YubiKey? [${hint}]: `,
  /** Asked when several keys are usable; how many follows. */
  selectKeyPrompt: (count: number): string => `Select a YubiKey [1-${count}]: `,
  /** Name of the key choice, in errors about it. */
  keyChoiceLabel: 'YubiKey choice',
  /** The only key was declined. */
  noKeySelected: 'No YubiKey selected',
  /** A card that breaks the card policy, in the key list; its violations follow, separated by `; `. */
  policyRefused: (violations: string): string => `card policy: ${violations}`,
  /** Added to the policy refusal when old firmware is the only gap and the command takes the override. */
  oldFirmwareOverrideHint: ' (override with --i-accept-old-firmware)',
  /** No key could be chosen because the card policy refused every card that was read. */
  noCompliantKey: 'No connected YubiKey meets the card policy; the list above says why',
  /** Refusal when the PW1 retry counter is 0 and the admin PIN still works. */
  pinBlocked:
    'The user PIN is blocked; unblock it with the admin PIN: gpg --card-edit, then admin, passwd and option 2',
  /** Refusal when the PW3 retry counter is 0: it may mean someone tried to guess the admin PIN. */
  adminPinBlocked:
    'The admin PIN is blocked, so someone may have tried to guess it; the card can only be wiped: run yksafe setup, ' +
    'which offers to wipe it',
  /** Refusal when the PW1 and PW3 retry counters are both 0: only a wipe makes the card usable again. */
  bothPinsBlocked:
    'The user and admin PINs are both blocked; the card can only be wiped: run yksafe setup, which offers to wipe it',
  /** Label of the user PIN tries line (a colon and the number follow). */
  pinTriesLabel: 'PIN tries left',
  /** Extra prompt before the PIN when only one try is left; it names {@link EN.lastPinTryAnswer}. */
  lastPinTryPrompt:
    'Only 1 PIN try left: a wrong PIN blocks the PIN. Type "yes" to enter the PIN (anything else aborts): ',
  /** The only answer to the last try prompt that proceeds to the PIN prompt; printable ASCII. */
  lastPinTryAnswer: 'yes',
  /** Name of the last try answer, in errors about it. */
  lastPinTryLabel: 'Last PIN try confirmation',
  /** The last try prompt was declined. */
  pinEntryAborted: 'PIN entry aborted by user',
  /** Prompt for the user PIN. */
  pinPrompt: 'YubiKey user PIN: ',
  /** Name of the user PIN, in errors about it. */
  pinLabel: 'PIN',
  /** Shown when the card waits for the touch that approves the signature. */
  touchRequest: 'Touch your YubiKey…',
  /** The card in the session is not the key chosen at discovery; its reader follows. */
  keyChanged: (readerName: string): string =>
    `The YubiKey in reader "${readerName}" is not the one selected (serial or address changed); refusing to continue`,
};

/** The text of the YubiKey device layer, in the locale of the environment. */
export const YUBIKEY_MESSAGES: typeof EN = localize<typeof EN>({ en: EN });

/** The English text of the YubiKey device layer: the reference every other locale follows. */
export const EN = {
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
  /** A key that holds a key, in the key list, in place of its address: it names no address, to keep the key private. */
  keyOnCardLabel: 'key on the card',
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
  /** No key could be chosen because the card policy refused every card that was read. */
  noCompliantKey: 'No connected YubiKey meets the card policy; the list above says why',
  /** Label of the user PIN tries line (a colon and the number follow). */
  pinTriesLabel: 'PIN tries left',
  /** Extra prompt before the PIN when only one try is left; it names {@link EN.lastPinTryAnswer}. */
  lastPinTryPrompt:
    'Only 1 PIN try left: a wrong PIN blocks the PIN. Type "yes" to enter the PIN (anything else aborts): ',
  /** The same prompt when the admin PIN is blocked, so that nothing can unblock the user PIN. */
  finalPinTryPrompt:
    'Only 1 PIN try left, and the admin PIN is blocked: a wrong PIN blocks the PIN for good, and the card, with its keys, ' +
    'can then only be wiped. Type "yes" to enter the PIN (anything else aborts): ',
  /**
   * Extra prompt before the admin PIN when only one try is left; the answer is {@link EN.lastPinTryAnswer}. Unlike the
   * user PIN, a blocked admin PIN cannot be unblocked.
   */
  lastAdminPinTryPrompt:
    'Only 1 admin PIN try left: a wrong PIN blocks it for good, and the card, with its keys, can then only be wiped. ' +
    'Type "yes" to enter the admin PIN (anything else aborts): ',
  /** Refusal to unblock a user PIN that still has tries left. */
  pinNotBlocked: 'The user PIN of this YubiKey is not blocked: there is nothing to unblock',
  /** No connected YubiKey has a user PIN to unblock; the key list names the reason for each. */
  nothingToUnblock: 'No connected YubiKey has a user PIN that can be unblocked here; the list above says why',
  /** The only answer to the last try prompt that proceeds to the PIN prompt; printable ASCII. */
  lastPinTryAnswer: 'yes',
  /** Name of the last try answer, in errors about it. */
  lastPinTryLabel: 'Last PIN try confirmation',
  /** The last try prompt was declined. */
  pinEntryAborted: 'PIN entry aborted by user',
  /** The card refused the user PIN; the tries line or the blocked error follows. */
  wrongPin: 'Wrong PIN',
  /** Prompt for the user PIN. */
  pinPrompt: 'YubiKey user PIN: ',
  /** Name of the user PIN, in errors about it. */
  pinLabel: 'PIN',
  /** Shown when the card waits for the touch that approves the signature. */
  touchRequest: 'Touch your YubiKey…',
  /** Shown when the card waits for one touch of several: which one, then how many. */
  touchRequestOf: (index: number, total: number): string => `Touch the YubiKey to sign (${index} of ${total})`,
  /** The card in the session is not the key chosen at discovery; its reader follows. */
  keyChanged: (readerName: string): string =>
    `The YubiKey in reader "${readerName}" is not the one selected (serial or address changed); refusing to continue`,
  /** DO 0103 already holds something before the first save of a configuration writes a new key. */
  configKeyReplace:
    'This YubiKey already holds a configuration key, maybe for a configuration on another computer. Replace it (that configuration can no longer be read)?',
  /** Asked before a save when the card holds no key for the configuration file on this computer. */
  configStartOver:
    'This YubiKey was reset, so the configuration on this computer can no longer be read. Delete it and start over from the defaults?',
};

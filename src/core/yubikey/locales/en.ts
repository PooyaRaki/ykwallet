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
  /** The card that holds the configuration key is not connected; its serial follows. */
  configCardMissing: (serial: string): string =>
    `The configuration is encrypted with a key on the YubiKey with serial ${serial}: connect that YubiKey. If it is ` +
    'lost or was wiped, the configuration cannot be read: delete ykwallet/config.json in your configuration folder ' +
    '(~/.config by default) and set the services again',
  /** Ends `configCardMissing` when some readers could not be read; their names and reasons follow. */
  configCardUnreadable: (readers: string): string => `. Readers that could not be read: ${readers}`,
  /** An encrypted configuration is needed but there is no terminal to type the PIN on. */
  configNeedsTerminal: 'The configuration is encrypted: run this in a terminal, to type the YubiKey user PIN',
  /** DO 0103 already holds something before `config encrypt` writes a new key. */
  configKeyReplace:
    'This YubiKey already holds a configuration key, maybe for another configuration. Replace it (that configuration can no longer be read)?',
  /** The offer to encrypt a plain configuration after it was written. */
  offerEncryptionPrompt:
    'Encrypt the configuration with a key on your YubiKey? Type "yes", "no" (ask again next time) or "never": ',
  /** Name of the answer to the offer, in errors about it. */
  offerEncryptionLabel: 'answer',
  /** The answers the offer accepts. */
  offerEncryptionAnswers: { yes: 'yes', yesShort: 'y', notNow: 'no', never: 'never' },
};

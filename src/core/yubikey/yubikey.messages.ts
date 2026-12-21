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
};

/** The German text of the YubiKey device layer. */
const DE: typeof EN = {
  notFound: 'Kein YubiKey gefunden. Führen Sie aus: gpgconf --kill scdaemon',
  noUsable: 'Kein verwendbarer YubiKey gefunden. Falls gpg läuft, führen Sie aus: gpgconf --kill scdaemon',
  gone: (readerName: string): string => `Der YubiKey im Leser „${readerName}“ ist nicht mehr verbunden`,
  discoveredTitle: 'Gefundene YubiKeys',
  usingTitle: 'Verwendeter YubiKey',
  unavailable: (reason: string): string => `nicht verfügbar: ${reason}`,
  emptySlotLabel: 'leerer Signatur-Slot',
  keyOnCardLabel: 'Schlüssel auf der Karte',
  keyDetails: (serial: string, firmware: string): string => `Seriennummer ${serial}  Firmware ${firmware}`,
  signerNotFound: (signer: string): string => `Kein gefundener YubiKey hat die Signer-Adresse ${signer}`,
  duplicateIdentity:
    'Zwei verbundene Geräte melden dieselbe Seriennummer oder Adresse; Abbruch (möglicherweise ein gefälschtes Gerät)',
  singleKeyPrompt: (hint: string): string => `Diesen YubiKey verwenden? [${hint}]: `,
  selectKeyPrompt: (count: number): string => `YubiKey auswählen [1-${count}]: `,
  keyChoiceLabel: 'YubiKey-Auswahl',
  noKeySelected: 'Kein YubiKey ausgewählt',
  noCompliantKey: 'Kein verbundener YubiKey erfüllt die Kartenrichtlinie; der Grund steht in der Liste oben',
  pinTriesLabel: 'Verbleibende PIN-Versuche',
  lastPinTryPrompt:
    'Nur noch 1 PIN-Versuch: Eine falsche PIN sperrt die PIN. Geben Sie "yes" ein, um mit der PIN fortzufahren (alles ' +
    'andere bricht ab): ',
  lastPinTryAnswer: 'yes',
  lastPinTryLabel: 'Bestätigung des letzten PIN-Versuchs',
  pinEntryAborted: 'PIN-Eingabe vom Benutzer abgebrochen',
  wrongPin: 'Falsche PIN',
  pinPrompt: 'Benutzer-PIN des YubiKeys: ',
  pinLabel: 'PIN',
  touchRequest: 'Berühren Sie Ihren YubiKey…',
  touchRequestOf: (index: number, total: number): string =>
    `Berühren Sie den YubiKey zum Signieren (${index} von ${total})`,
  keyChanged: (readerName: string): string =>
    `Der YubiKey im Leser „${readerName}“ ist nicht der ausgewählte (Seriennummer oder Adresse geändert); Abbruch`,
};

/** The text of the YubiKey device layer, in the locale of the environment. */
export const YUBIKEY_MESSAGES: typeof EN = localize<typeof EN>({ en: EN, de: DE });

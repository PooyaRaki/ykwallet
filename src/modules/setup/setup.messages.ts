import { localize } from '#src/shared/i18n/localize.ts';
import { PASSPHRASE_MAX_LENGTH } from '#src/modules/setup/setup.constants.ts';
import {
  PW3_MAX_LENGTH,
  PW3_MIN_LENGTH,
  DEFAULT_USER_PIN,
  DEFAULT_ADMIN_PIN,
} from '#src/core/openpgp/openpgp.constants.ts';

/** The English text of `ykwallet setup`: the reference every other locale follows. */
const EN = {
  /** Usage line of `ykwallet setup`, which takes no arguments. */
  usage: 'Usage: ykwallet setup',
  /** Help of `ykwallet setup --help`: the usage line, what the command does and its one option. */
  help:
    'Usage: ykwallet setup\n' +
    '\n' +
    'Sets up a YubiKey for signing: makes its Ethereum and Bitcoin keys (from a new seed phrase on this computer, or\n' +
    'on the YubiKey itself) or restores them from their seed phrase, sets the PINs and the signing policy, and prints\n' +
    'both addresses. It writes to the card, and replaces keys already there (in the signature or authentication\n' +
    'slot, an SSH or GPG key included) only after you type overwrite.\n' +
    '\n' +
    'Offline mode only (see ykwallet mode).\n' +
    '\n' +
    'Options:\n' +
    '  -h, --help   Show this help',
  /** Refusal when stderr is redirected: prompts and the seed phrase would go to a file or pipe instead of the screen. */
  stderrRedirected:
    'ykwallet setup must write to a terminal, but its stderr is redirected to a file or pipe, where the seed phrase ' +
    'would end up; run it again without redirecting stderr',
  /** The card in the reader changed after it was chosen; the reader name follows. */
  keyChanged: (readerName: string): string =>
    `The YubiKey in reader "${readerName}" is not the one selected (serial changed); refusing to set it up`,
  /** Refusal when an answer declines to go on. */
  aborted: 'Setup aborted by user',
  /** Name of a yes/no answer, in errors about it. */
  answerLabel: 'Answer',
  /** Name of a typed confirmation, in errors about it. */
  confirmationLabel: 'Confirmation',
  /** The steps of the card write: a short name for errors, and the progress line shown before the step. */
  writeStep: {
    verifyAdminPin: { name: 'admin PIN check', progress: 'Checking the admin PIN…' },
    kdf: { name: 'PIN hashing (KDF)', progress: 'Turning on PIN hashing (KDF)…' },
    userPin: { name: 'new user PIN', progress: 'Setting the new user PIN…' },
    adminPin: { name: 'new admin PIN', progress: 'Setting the new admin PIN…' },
    verifyNewAdminPin: { name: 'new admin PIN check', progress: 'Checking the new admin PIN…' },
    attributes: { name: 'key attributes', progress: 'Writing the key attributes…' },
    keyImport: { name: 'key import', progress: 'Importing the key…' },
    keyGeneration: { name: 'key generation', progress: 'Generating the key on the YubiKey…' },
    fingerprint: { name: 'fingerprint', progress: 'Writing the key fingerprint…' },
    generationTime: { name: 'generation time', progress: 'Writing the key generation time…' },
    authFingerprint: { name: 'Bitcoin key fingerprint', progress: 'Writing the Bitcoin key fingerprint…' },
    authGenerationTime: { name: 'Bitcoin key generation time', progress: 'Writing the Bitcoin key generation time…' },
    touch: { name: 'touch policy', progress: 'Setting the touch policy to fixed…' },
    authTouch: { name: 'Bitcoin touch policy', progress: 'Setting the Bitcoin key touch policy to fixed…' },
    pinOnce: { name: 'PIN once', progress: 'Making the PIN valid for one signature…' },
  },
  /** A step before the key failed: the step name, the card's error, then what the PINs are now. */
  stoppedAt: (step: string, reason: string, pins: string): string => `Setup stopped at the ${step}: ${reason}. ${pins}`,
  /** A write after the key failed: the step name, then the card's error. */
  notWritten: (step: string, reason: string): string => `The ${step} was not written: ${reason}`,
  /** Added to a failure before the key step when no PIN has changed yet. */
  pinsUnchanged: 'The PINs on the card are unchanged, and no key was written.',
  /**
   * Added to a failure after the KDF write and before a new PIN is set: writing the KDF-DO reset both PINs. The
   * factory PINs are public protocol defaults, not secrets.
   */
  pinsFactory: `The PINs are now the factory defaults (user ${DEFAULT_USER_PIN}, admin ${DEFAULT_ADMIN_PIN}), and no key was written.`,
  /** Says what each PIN is now, for a failure once one PIN has changed: the user PIN's state, then the admin PIN's. */
  pinsChanged: (user: string, admin: string): string =>
    `The user PIN is ${user} and the admin PIN is ${admin}; no key was written.`,
  /** What each PIN is now, by PIN and by state. */
  pinState: {
    user: { unchanged: 'unchanged', factory: `the factory default ${DEFAULT_USER_PIN}`, new: 'the new one' },
    admin: { unchanged: 'unchanged', factory: `the factory default ${DEFAULT_ADMIN_PIN}`, new: 'the new one' },
  },
  /**
   * Shown when every attempt of the key import or generation failed, by where the key is made. A generation whose
   * answer was lost (card unplugged) may still have replaced the key, so the card case does not claim there is none.
   */
  keyAbandoned: {
    seed: 'No key was written. Destroy the seed phrase you wrote down; it is on no card.',
    restore: 'No key was written. Keep your seed phrase: it is still the backup of this key.',
    card:
      'The key generation did not finish. The card may hold no key, or a new key it could not report; do not use ' +
      'it until setup is run again.',
  },
  /**
   * Shown when every attempt failed after the Ethereum key was imported at least once: it may be on the card, without
   * the Bitcoin key, so the seed phrase must be kept either way.
   */
  keyPartlyWritten: {
    seed:
      'The Bitcoin key could not be written, but the new Ethereum key may already be on the card. Keep the seed ' +
      'phrase you wrote down, and run setup again (option 3) before you use this card.',
    restore:
      'The Bitcoin key could not be written, but the Ethereum key may already be on the card. Keep your seed ' +
      'phrase, and run setup again (option 3) before you use this card.',
  },
  /** Shown when the key read back from the card is not the one setup put there, by where the key is made. */
  keyMismatch: {
    seed:
      'The key on the card does not match the generated key. Destroy the seed phrase you wrote down, and do not ' +
      'use this card until setup is run again.',
    restore:
      'The key on the card does not match the restored key. Keep your seed phrase, and do not use this card until ' +
      'setup is run again.',
    card: 'The key on the card does not match the key it generated. Do not use this card until setup is run again.',
  },
  /** The answer that lets setup destroy the key in the slot; printable ASCII. */
  overwriteAnswer: 'overwrite',
  /** Prompt for the overwrite answer; it names {@link EN.overwriteAnswer}. */
  overwritePrompt: 'Type "overwrite" to destroy these keys and continue (anything else aborts): ',
  /** Title of the overwrite warning box: what happens. */
  overwriteTitle: 'Setup will destroy the keys on this card',
  /** Leads the overwrite warning's list of keys. */
  overwriteListHead: 'On the card now:',
  /**
   * The overwrite warning's items, one per key, each broken into lines (the box does not wrap). They name no address,
   * to keep the keys private.
   */
  overwriteItem: {
    ethereum: ['Ethereum key: a Safe that lists its address as an owner', 'loses this YubiKey as a signer.'],
    bitcoin: ['Bitcoin key: its funds are lost unless you keep its', 'seed phrase.'],
    otherAuthentication: ['Another key in the authentication slot,', 'such as an SSH or GPG key.'],
  },
  /** Last line of the overwrite and wipe warnings. */
  cannotBeUndone: 'This cannot be undone.',
  /** The answer that says the seed is on paper; printable ASCII. */
  seedDoneAnswer: 'done',
  /** Prompt for the seed backup answer; it names {@link EN.seedDoneAnswer}. */
  seedDonePrompt: 'Type "done" once the 24 words are on paper: ',
  /** Prompt for the admin PIN already on the card. */
  adminPinPrompt: 'YubiKey admin PIN: ',
  /** Name of the admin PIN, in errors about it. */
  adminPinLabel: 'Admin PIN',
  /** Refusal for a typed admin PIN of the wrong length; it never shows what was typed. */
  adminPinLength: `The admin PIN must be ${PW3_MIN_LENGTH} to ${PW3_MAX_LENGTH} bytes`,
  /** The name of each PIN, in prompts and errors. */
  pinName: { user: 'user PIN', admin: 'admin PIN' },
  /** Asks whether to set a new PIN; its name follows. */
  newPinQuestion: (name: string): string => `Set a new ${name}?`,
  /** Prompts for a new PIN, entered twice; its name is filled in. */
  newPinPrompt: (name: string): string => `New ${name}: `,
  newPinRepeatPrompt: (name: string): string => `Repeat the new ${name}: `,
  newPinLabel: (name: string): string => `New ${name}`,
  /** A new PIN of the wrong length: its name, then the shortest and longest length in bytes. */
  newPinLength: (name: string, minLength: number, maxLength: number): string =>
    `The new ${name} must be ${minLength} to ${maxLength} bytes`,
  /** A new PIN equal to the factory one; its name follows. */
  newPinIsFactory: (name: string): string => `The new ${name} must not be the factory default`,
  /** The mismatch refusal; it never shows what was typed. */
  entriesDiffer: 'The two entries do not match',
  /** Heading of the section where the words of a seed phrase are typed in. */
  seedEntryTitle: 'Your seed phrase',
  /** Explanation shown before the words are typed in. */
  seedEntryExplanation: 'Type the 24 words in order, one per prompt. Each letter shows as *.\n',
  /** Prompt for one word of the seed phrase. */
  seedWordPrompt: (position: number, count: number): string => `Word ${position} of ${count}: `,
  /** Names a seed phrase word in input refusals. */
  seedWordLabel: 'Word',
  /** Refusal of 24 typed words whose checksum is wrong; it never names a word. */
  invalidSeedPhrase:
    'These 24 words are not a valid seed phrase. Check the paper and run setup again; nothing was written.',
  /** Refusal for a typed word that is not in the list; it says no more than that, and never repeats the word. */
  seedWordUnknown: 'That word is wrong',
  /** Heading of the passphrase section. */
  passphraseTitle: 'Passphrase',
  /** The lines shown before the passphrase prompts, by where the seed comes from. */
  passphraseExplanation: {
    seed:
      'A passphrase is required. It is never stored, not even on the card: with it the 24 words alone are useless, and if you forget it the backup is worthless.\n' +
      'Keep it apart from the paper with the words.\n',
    restore:
      'Type the passphrase you used when this key was made. A different passphrase gives a different address.\n' +
      'Nothing you type here is shown.\n',
  },
  /** Prompts for the passphrase, entered twice. */
  passphraseRequest: { prompt: 'Passphrase: ', repeatPrompt: 'Repeat the passphrase: ', label: 'Passphrase' },
  /** Refusal for a passphrase of the wrong length. */
  passphraseLength: `The passphrase must be 1 to ${PASSPHRASE_MAX_LENGTH} bytes`,
  /** Title of the box around the seed words. */
  seedTitle: 'Recovery phrase (24 words)',
  /** The note shown under the seed words. */
  seedNote:
    'Write these 24 words down on paper, in order. Never type them into a computer or photograph them.\n' +
    'They are the only backup of the keys: they restore both the Ethereum and the Bitcoin wallet. The screen is ' +
    'cleared once you confirm.\n',
  /** Internal error when the laid-out seed grid and the words do not line up; it never names a word. */
  seedGridMismatch: 'The seed grid does not fit the words',
  /** Heading shown before the settings questions. */
  settingsTitle: 'Card settings (nothing is written until the end)',
  /** Heading shown before the card is written. */
  writeTitle: 'Writing to the YubiKey',
  /** Shown in the settings when the PIN stays valid for several signatures: setup always changes it, without asking. */
  pinOnceWillBeOn: 'PIN valid for one signature only: will be turned on, so every signature asks for the PIN',
  /** Shown in the settings when the PIN is already valid for one signature only. */
  pinOnceAlreadyOn: 'PIN valid for one signature only: already on',
  /** Shown in the settings when the card has no KDF yet: setup always turns it on, without asking. */
  kdfWillBeOn: 'PIN hashing (KDF): will be turned on, so both PINs must be set again',
  /** Shown in the settings when the card already has the KDF. */
  kdfAlreadyOn: 'PIN hashing (KDF): already on',
  /** Shown in the settings when the card's touch policy is not `fixed` yet: setup always sets it, without asking. */
  touchWillBeFixed:
    'Touch for every signature: will be set to fixed (it cannot be turned off again without deleting the key)',
  /** Shown in the settings when the card's touch policy is already `fixed`. */
  touchAlreadyFixed: 'Touch for every signature: already fixed',
  /** Heading of the question that offers where the key is made. */
  keyOriginTitle: 'Where should the key be created?',
  /** Where the key can come from, shown once before the prompt; the answers are `1`, `2` and `3`. */
  keyOriginOptions:
    '  1) On this computer: you write down 24 words and can restore the key if the YubiKey is lost.\n' +
    "  2) On the YubiKey: the key never leaves the card. It can't be backed up; if the YubiKey is lost, this Safe " +
    'owner is gone.\n' +
    '  3) Restore from your seed phrase: put back a key you made with option 1, from its 24 words and passphrase.\n',
  /** Prompt for the key origin answer. */
  keyOriginPrompt: 'Choose 1, 2 or 3: ',
  /** Asked once more before the key is generated on the card. */
  noBackupQuestion: 'Generate the key on the YubiKey? It cannot be backed up.',
  /** Title of the box around the new Ethereum address. */
  addressTitle: 'Your Ethereum address',
  /** Title of the box around the new Bitcoin address. */
  bitcoinAddressTitle: 'Your Bitcoin address',
  /** Shown on stderr under the address boxes, by where the key came from. */
  safeOwnerNote: {
    seed: 'Add your Ethereum address as a Safe owner.',
    card: 'Add your Ethereum address as a Safe owner.',
    restore:
      'Check that your Ethereum address is the owner address your Safe already has. If it is not, a word or the ' +
      'passphrase differs: do not use this card.',
  },
  /** Reminds of a signing policy item still off on the card; the item follows. */
  policyReminder: (gap: string): string =>
    `Still off, so ykwallet refuses to sign with this card until it is on: ${gap}`,
  /** A write after the key failed: the step name, then what to do. */
  stoppedAfterKey: (step: string, advice: string): string =>
    `The key is on the card, but setup stopped at the ${step}; ${advice}`,
  /** A chosen setting reads back off after the write; its step name follows. */
  settingNotOn: (setting: string): string =>
    `The key is on the card, but the ${setting} is not on after writing it; check the card with gpg --card-status ` +
    'before using it with ykwallet safe sign',
  /** What to do after each write that follows the key import or generation fails. */
  failedStepAdvice: {
    fingerprint:
      'gpg and ykman may show the slot as empty or with the old fingerprint, though ykwallet safe sign can use the key; ' +
      'run setup again only if you accept a new key and address',
    generationTime: 'this is cosmetic',
    authFingerprint:
      'gpg and ykman may show the authentication slot as empty or with the old fingerprint, though ykwallet btc can ' +
      'use the key; run setup again only if you accept new keys and addresses',
    authGenerationTime: 'this is cosmetic',
    touch: 'set it with ykman openpgp keys set-touch sig fixed',
    authTouch: 'set it with ykman openpgp keys set-touch aut fixed',
    pinOnce: 'set it with gpg --card-edit, then admin and forcesig',
  },
  // The card reset, offered once the admin PIN is blocked.
  /** Title of the danger box that warns the card is about to be wiped: what happens, by why. */
  wipeWarningTitle: {
    lastTry: 'Last admin PIN try: a wrong PIN wipes this card',
    blocked: 'Admin PIN blocked: the card must be wiped to be used again',
  },
  /** Leads the wipe warning's list of what the wipe does. */
  wipeWarningListHead: 'Wiping the card:',
  /**
   * The wipe warning's items, each broken into lines (the box does not wrap). `ethereumKey` and `otherKeys` replace
   * `allKeys` when the signature slot holds a key; none names an address, to keep the key private.
   */
  wipeWarningItem: {
    ethereumKey: ['deletes the Ethereum key in the signature slot'],
    otherKeys: ['deletes every other OpenPGP key (encryption and authentication)'],
    allKeys: ['deletes every OpenPGP key (signature, encryption and authentication)'],
    pins: ['resets both PINs to the factory values'],
  },
  /** Asked after the wipe warning on a card whose admin PIN is already blocked. */
  wipeQuestion: 'Wipe the card now?',
  /** Shown after the card refuses an admin PIN. */
  wrongAdminPin: 'Wrong admin PIN',
  /** Label of the admin PIN tries line (a colon and the number follow). */
  adminTriesLabel: 'Admin PIN tries left',
  /** Progress line while the card is wiped. */
  resetProgress: 'Wiping the OpenPGP app of the YubiKey…',
  /**
   * Ends a run that wiped the card: setup stops, and the user runs it again. The factory PINs are public protocol
   * defaults, not secrets.
   */
  cardReset:
    'The YubiKey was reset: every OpenPGP key on it is gone and both PINs are the factory defaults ' +
    `(user ${DEFAULT_USER_PIN}, admin ${DEFAULT_ADMIN_PIN}). Run ykwallet setup again to set it up.`,
  /** Refusal when the card reset is asked for while the admin PIN still has tries left. */
  resetRefused: 'The admin PIN is not blocked; refusing to reset the card',
  /** Failure when the reset stops before TERMINATE DF: nothing was deleted, and the admin PIN is still blocked. */
  resetStopped:
    'The card reset stopped before anything was deleted: the card did not block its user PIN as expected. Run ' +
    'ykwallet setup again to retry, or wipe the card with ykman openpgp reset',
  /** The reset stop, with the card's error after it. */
  resetStoppedBecause: (stopped: string, reason: string): string => `${stopped} (${reason})`,
  /** Failure when the card does not read back blank, with both PINs' tries restored, after the reset. */
  resetUnfinished: 'The card reset did not finish; check the card with ykman openpgp info before using it',
  /** One line on `ykwallet setup`, for the overview. */
  summary: 'Set up a YubiKey for signing (writes to the card)',
};

/** The German text of `ykwallet setup`. */
const DE: typeof EN = {
  usage: 'Aufruf: ykwallet setup',
  help:
    'Aufruf: ykwallet setup\n' +
    '\n' +
    'Richtet einen YubiKey zum Signieren ein: erzeugt seine Ethereum- und Bitcoin-Schlüssel (aus einer neuen Seed-Phrase\n' +
    'auf diesem Computer oder auf dem YubiKey selbst) oder stellt sie aus ihrer Seed-Phrase wieder her, setzt die PINs\n' +
    'und die Signaturrichtlinie und gibt beide Adressen aus. Der Befehl schreibt auf die Karte und ersetzt bereits\n' +
    'vorhandene Schlüssel (im Signatur- oder Authentifizierungs-Slot, auch einen SSH- oder GPG-Schlüssel) erst,\n' +
    'nachdem Sie overwrite eingegeben haben.\n' +
    '\n' +
    'Nur im Offline-Modus (siehe ykwallet mode).\n' +
    '\n' +
    'Optionen:\n' +
    '  -h, --help   Diese Hilfe anzeigen',
  stderrRedirected:
    'ykwallet setup muss in ein Terminal schreiben, aber stderr ist in eine Datei oder Pipe umgeleitet, in der die ' +
    'Seed-Phrase landen würde; führen Sie es erneut aus, ohne stderr umzuleiten',
  keyChanged: (readerName: string): string =>
    `Der YubiKey im Leser „${readerName}“ ist nicht der ausgewählte (Seriennummer geändert); er wird nicht eingerichtet`,
  aborted: 'Einrichtung vom Benutzer abgebrochen',
  answerLabel: 'Antwort',
  confirmationLabel: 'Bestätigung',
  writeStep: {
    verifyAdminPin: { name: 'Prüfung der Admin-PIN', progress: 'Admin-PIN wird geprüft…' },
    kdf: { name: 'PIN-Hashing (KDF)', progress: 'PIN-Hashing (KDF) wird eingeschaltet…' },
    userPin: { name: 'neue Benutzer-PIN', progress: 'Neue Benutzer-PIN wird gesetzt…' },
    adminPin: { name: 'neue Admin-PIN', progress: 'Neue Admin-PIN wird gesetzt…' },
    verifyNewAdminPin: { name: 'Prüfung der neuen Admin-PIN', progress: 'Neue Admin-PIN wird geprüft…' },
    attributes: { name: 'Schlüsselattribute', progress: 'Schlüsselattribute werden geschrieben…' },
    keyImport: { name: 'Schlüsselimport', progress: 'Schlüssel wird importiert…' },
    keyGeneration: { name: 'Schlüsselerzeugung', progress: 'Schlüssel wird auf dem YubiKey erzeugt…' },
    fingerprint: { name: 'Fingerabdruck', progress: 'Fingerabdruck des Schlüssels wird geschrieben…' },
    generationTime: { name: 'Erzeugungszeitpunkt', progress: 'Erzeugungszeitpunkt des Schlüssels wird geschrieben…' },
    authFingerprint: {
      name: 'Fingerabdruck des Bitcoin-Schlüssels',
      progress: 'Fingerabdruck des Bitcoin-Schlüssels wird geschrieben…',
    },
    authGenerationTime: {
      name: 'Erzeugungszeitpunkt des Bitcoin-Schlüssels',
      progress: 'Erzeugungszeitpunkt des Bitcoin-Schlüssels wird geschrieben…',
    },
    touch: { name: 'Touch-Richtlinie', progress: 'Touch-Richtlinie wird auf fixed gesetzt…' },
    authTouch: {
      name: 'Touch-Richtlinie des Bitcoin-Schlüssels',
      progress: 'Touch-Richtlinie des Bitcoin-Schlüssels wird auf fixed gesetzt…',
    },
    pinOnce: { name: 'PIN für nur eine Signatur', progress: 'PIN wird auf nur eine Signatur eingestellt…' },
  },
  stoppedAt: (step: string, reason: string, pins: string): string =>
    `Einrichtung abgebrochen bei „${step}“: ${reason}. ${pins}`,
  notWritten: (step: string, reason: string): string => `„${step}“ wurde nicht geschrieben: ${reason}`,
  pinsUnchanged: 'Die PINs auf der Karte sind unverändert, und es wurde kein Schlüssel geschrieben.',
  pinsFactory: `Die PINs sind jetzt die Werksvorgaben (Benutzer ${DEFAULT_USER_PIN}, Admin ${DEFAULT_ADMIN_PIN}), und es wurde kein Schlüssel geschrieben.`,
  pinsChanged: (user: string, admin: string): string =>
    `Die Benutzer-PIN ist ${user} und die Admin-PIN ist ${admin}; es wurde kein Schlüssel geschrieben.`,
  pinState: {
    user: { unchanged: 'unverändert', factory: `die Werksvorgabe ${DEFAULT_USER_PIN}`, new: 'die neue' },
    admin: { unchanged: 'unverändert', factory: `die Werksvorgabe ${DEFAULT_ADMIN_PIN}`, new: 'die neue' },
  },
  keyAbandoned: {
    seed: 'Es wurde kein Schlüssel geschrieben. Vernichten Sie die aufgeschriebene Seed-Phrase; sie ist auf keiner Karte.',
    restore:
      'Es wurde kein Schlüssel geschrieben. Bewahren Sie Ihre Seed-Phrase auf: Sie ist weiterhin das Backup dieses ' +
      'Schlüssels.',
    card:
      'Die Schlüsselerzeugung wurde nicht abgeschlossen. Die Karte enthält vielleicht keinen Schlüssel oder einen neuen, ' +
      'den sie nicht melden konnte; verwenden Sie sie nicht, bis setup erneut ausgeführt wurde.',
  },
  keyPartlyWritten: {
    seed:
      'Der Bitcoin-Schlüssel konnte nicht geschrieben werden, aber der neue Ethereum-Schlüssel ist vielleicht schon auf ' +
      'der Karte. Bewahren Sie die aufgeschriebene Seed-Phrase auf, und führen Sie setup erneut aus (Option 3), bevor ' +
      'Sie diese Karte verwenden.',
    restore:
      'Der Bitcoin-Schlüssel konnte nicht geschrieben werden, aber der Ethereum-Schlüssel ist vielleicht schon auf der ' +
      'Karte. Bewahren Sie Ihre Seed-Phrase auf, und führen Sie setup erneut aus (Option 3), bevor Sie diese Karte ' +
      'verwenden.',
  },
  keyMismatch: {
    seed:
      'Der Schlüssel auf der Karte stimmt nicht mit dem erzeugten Schlüssel überein. Vernichten Sie die ' +
      'aufgeschriebene Seed-Phrase, und verwenden Sie diese Karte nicht, bis setup erneut ausgeführt wurde.',
    restore:
      'Der Schlüssel auf der Karte stimmt nicht mit dem wiederhergestellten Schlüssel überein. Bewahren Sie Ihre ' +
      'Seed-Phrase auf, und verwenden Sie diese Karte nicht, bis setup erneut ausgeführt wurde.',
    card:
      'Der Schlüssel auf der Karte stimmt nicht mit dem von ihr erzeugten Schlüssel überein. Verwenden Sie diese Karte ' +
      'nicht, bis setup erneut ausgeführt wurde.',
  },
  overwriteAnswer: 'overwrite',
  overwritePrompt:
    'Geben Sie "overwrite" ein, um diese Schlüssel zu vernichten und fortzufahren (alles andere bricht ab): ',
  overwriteTitle: 'Setup vernichtet die Schlüssel auf dieser Karte',
  overwriteListHead: 'Jetzt auf der Karte:',
  overwriteItem: {
    ethereum: [
      'Ethereum-Schlüssel: Ein Safe, der seine Adresse als',
      'Eigentümer führt, verliert diesen YubiKey als Signer.',
    ],
    bitcoin: ['Bitcoin-Schlüssel: Sein Guthaben ist verloren, wenn Sie', 'seine Seed-Phrase nicht aufbewahrt haben.'],
    otherAuthentication: ['Ein anderer Schlüssel im Authentifizierungs-Slot,', 'etwa ein SSH- oder GPG-Schlüssel.'],
  },
  cannotBeUndone: 'Dies kann nicht rückgängig gemacht werden.',
  seedDoneAnswer: 'done',
  seedDonePrompt: 'Geben Sie "done" ein, sobald die 24 Wörter auf Papier stehen: ',
  adminPinPrompt: 'Admin-PIN des YubiKeys: ',
  adminPinLabel: 'Admin-PIN',
  adminPinLength: `Die Admin-PIN muss ${PW3_MIN_LENGTH} bis ${PW3_MAX_LENGTH} Bytes lang sein`,
  pinName: { user: 'Benutzer-PIN', admin: 'Admin-PIN' },
  newPinQuestion: (name: string): string => `Eine neue ${name} setzen?`,
  newPinPrompt: (name: string): string => `Neue ${name}: `,
  newPinRepeatPrompt: (name: string): string => `Neue ${name} wiederholen: `,
  newPinLabel: (name: string): string => `Neue ${name}`,
  newPinLength: (name: string, minLength: number, maxLength: number): string =>
    `Die neue ${name} muss ${minLength} bis ${maxLength} Bytes lang sein`,
  newPinIsFactory: (name: string): string => `Die neue ${name} darf nicht die Werksvorgabe sein`,
  entriesDiffer: 'Die beiden Eingaben stimmen nicht überein',
  seedEntryTitle: 'Ihre Seed-Phrase',
  seedEntryExplanation:
    'Geben Sie die 24 Wörter der Reihe nach ein, eines pro Eingabe. Jeder Buchstabe erscheint als *.\n',
  seedWordPrompt: (position: number, count: number): string => `Wort ${position} von ${count}: `,
  seedWordLabel: 'Wort',
  invalidSeedPhrase:
    'Diese 24 Wörter sind keine gültige Seed-Phrase. Prüfen Sie das Papier und führen Sie setup erneut aus; es wurde ' +
    'nichts geschrieben.',
  seedWordUnknown: 'Dieses Wort ist falsch',
  passphraseTitle: 'Passphrase',
  passphraseExplanation: {
    seed:
      'Eine Passphrase ist erforderlich. Sie wird nie gespeichert, auch nicht auf der Karte: Ohne sie sind die 24 Wörter allein nutzlos, und wenn Sie sie vergessen, ist das Backup wertlos.\n' +
      'Bewahren Sie sie getrennt von dem Papier mit den Wörtern auf.\n',
    restore:
      'Geben Sie die Passphrase ein, die Sie beim Erzeugen dieses Schlüssels verwendet haben. Eine andere Passphrase ergibt eine andere Adresse.\n' +
      'Nichts, was Sie hier eingeben, wird angezeigt.\n',
  },
  passphraseRequest: { prompt: 'Passphrase: ', repeatPrompt: 'Passphrase wiederholen: ', label: 'Passphrase' },
  passphraseLength: `Die Passphrase muss 1 bis ${PASSPHRASE_MAX_LENGTH} Bytes lang sein`,
  seedTitle: 'Wiederherstellungsphrase (24 Wörter)',
  seedNote:
    'Schreiben Sie diese 24 Wörter der Reihe nach auf Papier. Tippen Sie sie nie in einen Computer und fotografieren Sie sie nie.\n' +
    'Sie sind das einzige Backup der Schlüssel: Sie stellen sowohl die Ethereum- als auch die Bitcoin-Wallet wieder ' +
    'her. Der Bildschirm wird geleert, sobald Sie bestätigen.\n',
  seedGridMismatch: 'Das Seed-Raster passt nicht zu den Wörtern',
  settingsTitle: 'Karteneinstellungen (bis zum Ende wird nichts geschrieben)',
  writeTitle: 'Schreiben auf den YubiKey',
  pinOnceWillBeOn: 'PIN nur für eine Signatur gültig: wird eingeschaltet, sodass jede Signatur nach der PIN fragt',
  pinOnceAlreadyOn: 'PIN nur für eine Signatur gültig: bereits eingeschaltet',
  kdfWillBeOn: 'PIN-Hashing (KDF): wird eingeschaltet, daher müssen beide PINs neu gesetzt werden',
  kdfAlreadyOn: 'PIN-Hashing (KDF): bereits eingeschaltet',
  touchWillBeFixed:
    'Berührung für jede Signatur: wird auf fixed gesetzt (lässt sich nicht wieder ausschalten, ohne den Schlüssel zu löschen)',
  touchAlreadyFixed: 'Berührung für jede Signatur: bereits fixed',
  keyOriginTitle: 'Wo soll der Schlüssel erzeugt werden?',
  keyOriginOptions:
    '  1) Auf diesem Computer: Sie schreiben 24 Wörter auf und können den Schlüssel wiederherstellen, wenn der YubiKey verloren geht.\n' +
    '  2) Auf dem YubiKey: Der Schlüssel verlässt die Karte nie. Ein Backup ist nicht möglich; geht der YubiKey ' +
    'verloren, ist dieser Safe-Eigentümer weg.\n' +
    '  3) Aus Ihrer Seed-Phrase wiederherstellen: einen mit Option 1 erzeugten Schlüssel aus seinen 24 Wörtern und der Passphrase zurückholen.\n',
  keyOriginPrompt: '1, 2 oder 3 wählen: ',
  noBackupQuestion: 'Den Schlüssel auf dem YubiKey erzeugen? Ein Backup ist nicht möglich.',
  addressTitle: 'Ihre Ethereum-Adresse',
  bitcoinAddressTitle: 'Ihre Bitcoin-Adresse',
  safeOwnerNote: {
    seed: 'Fügen Sie Ihre Ethereum-Adresse als Safe-Eigentümer hinzu.',
    card: 'Fügen Sie Ihre Ethereum-Adresse als Safe-Eigentümer hinzu.',
    restore:
      'Prüfen Sie, ob Ihre Ethereum-Adresse die Eigentümer-Adresse ist, die Ihr Safe bereits hat. Wenn nicht, weicht ' +
      'ein Wort oder die Passphrase ab: Verwenden Sie diese Karte nicht.',
  },
  policyReminder: (gap: string): string =>
    `Noch ausgeschaltet; ykwallet signiert mit dieser Karte erst, wenn dies eingeschaltet ist: ${gap}`,
  stoppedAfterKey: (step: string, advice: string): string =>
    `Der Schlüssel ist auf der Karte, aber die Einrichtung ist bei „${step}“ stehen geblieben; ${advice}`,
  settingNotOn: (setting: string): string =>
    `Der Schlüssel ist auf der Karte, aber „${setting}“ ist nach dem Schreiben nicht aktiv; prüfen Sie die Karte mit gpg ` +
    '--card-status, bevor Sie sie mit ykwallet safe sign verwenden',
  failedStepAdvice: {
    fingerprint:
      'gpg und ykman zeigen den Slot vielleicht als leer oder mit dem alten Fingerabdruck an, obwohl ykwallet safe sign ' +
      'den Schlüssel verwenden kann; führen Sie setup nur dann erneut aus, wenn Sie einen neuen Schlüssel und eine neue ' +
      'Adresse akzeptieren',
    generationTime: 'das ist nur kosmetisch',
    authFingerprint:
      'gpg und ykman zeigen den Authentifizierungs-Slot vielleicht als leer oder mit dem alten Fingerabdruck an, obwohl ' +
      'ykwallet btc den Schlüssel verwenden kann; führen Sie setup nur dann erneut aus, wenn Sie neue Schlüssel und ' +
      'Adressen akzeptieren',
    authGenerationTime: 'das ist nur kosmetisch',
    touch: 'setzen Sie sie mit ykman openpgp keys set-touch sig fixed',
    authTouch: 'setzen Sie sie mit ykman openpgp keys set-touch aut fixed',
    pinOnce: 'stellen Sie dies mit gpg --card-edit, dann admin und forcesig ein',
  },
  wipeWarningTitle: {
    lastTry: 'Letzter Versuch für die Admin-PIN: Eine falsche PIN löscht diese Karte',
    blocked: 'Admin-PIN gesperrt: Die Karte muss vor der weiteren Nutzung gelöscht werden',
  },
  wipeWarningListHead: 'Das Löschen der Karte:',
  wipeWarningItem: {
    ethereumKey: ['löscht den Ethereum-Schlüssel im Signatur-Slot'],
    otherKeys: ['löscht alle anderen OpenPGP-Schlüssel (Verschlüsselung und', 'Authentifizierung)'],
    allKeys: ['löscht alle OpenPGP-Schlüssel (Signatur, Verschlüsselung und', 'Authentifizierung)'],
    pins: ['setzt beide PINs auf die Werksvorgaben zurück'],
  },
  wipeQuestion: 'Die Karte jetzt löschen?',
  wrongAdminPin: 'Falsche Admin-PIN',
  adminTriesLabel: 'Verbleibende Versuche für die Admin-PIN',
  resetProgress: 'OpenPGP-Anwendung des YubiKeys wird gelöscht…',
  cardReset:
    'Der YubiKey wurde zurückgesetzt: Alle OpenPGP-Schlüssel darauf sind gelöscht, und beide PINs sind die ' +
    `Werksvorgaben (Benutzer ${DEFAULT_USER_PIN}, Admin ${DEFAULT_ADMIN_PIN}). Führen Sie ykwallet setup erneut aus, um ihn einzurichten.`,
  resetRefused: 'Die Admin-PIN ist nicht gesperrt; die Karte wird nicht zurückgesetzt',
  resetStopped:
    'Das Zurücksetzen der Karte wurde abgebrochen, bevor etwas gelöscht wurde: Die Karte hat ihre Benutzer-PIN nicht wie ' +
    'erwartet gesperrt. Führen Sie ykwallet setup erneut aus, oder löschen Sie die Karte mit ykman openpgp reset',
  resetStoppedBecause: (stopped: string, reason: string): string => `${stopped} (${reason})`,
  resetUnfinished:
    'Das Zurücksetzen der Karte wurde nicht abgeschlossen; prüfen Sie die Karte mit ykman openpgp info, bevor Sie sie ' +
    'verwenden',
  summary: 'Einen YubiKey zum Signieren einrichten (schreibt auf die Karte)',
};

/** The text of `ykwallet setup`, in the locale of the environment. */
export const SETUP_MESSAGES: typeof EN = localize<typeof EN>({ en: EN, de: DE });

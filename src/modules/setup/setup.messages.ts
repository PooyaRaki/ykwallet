import { localize } from '#src/shared/i18n/localize.ts';
import { MAX_ENTRY_ATTEMPTS, PASSPHRASE_MAX_LENGTH } from '#src/modules/setup/setup.constants.ts';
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
  /** Title of the overwrite warning box. */
  overwriteTitle: 'Key already on the card',
  /** Start of the overwrite warning; the address of the key in the slot follows. */
  overwriteHead: 'The signature slot already holds a key: ',
  /** Follows the Ethereum address in the overwrite warning. */
  overwriteSafeLoss: 'A Safe that has this address as an owner loses this YubiKey as a signer.',
  /** Start of the overwrite warning's Bitcoin line; the address of the key in the authentication slot follows. */
  overwriteBitcoinHead: 'The authentication slot holds a Bitcoin key: ',
  /** Follows the Bitcoin address in the overwrite warning. */
  overwriteBitcoinLoss: 'Bitcoin at this address is lost unless you keep the seed phrase of this key.',
  /** The authentication slot holds a key that is not a Bitcoin key. */
  overwriteOtherAuthKey: 'The authentication slot holds another key (such as an SSH or GPG key).',
  /** Last line of the overwrite warning. */
  overwriteDestroyed: 'Setup destroys every key listed here for good.',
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
  /** The error once the last attempt of an entry is refused; the reason follows. */
  tooManyAttempts: (reason: string): string => `Gave up after ${MAX_ENTRY_ATTEMPTS} failed attempts: ${reason}`,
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
  seedEntryExplanation: 'Type the 24 words in order, one per prompt. Nothing you type is shown.\n',
  /** Prompt for one word of the seed phrase. */
  seedWordPrompt: (position: number, count: number): string => `Word ${position} of ${count}: `,
  /** Names a seed phrase word in input refusals. */
  seedWordLabel: 'Word',
  /** Refusal of 24 typed words whose checksum is wrong; it never names a word. */
  invalidSeedPhrase:
    'These 24 words are not a valid seed phrase. Check the paper and run setup again; nothing was written.',
  /** Refusal for a typed word that is not in the list; it never repeats the word. */
  seedWordUnknown: 'That is not a word of the BIP-39 English list',
  /** Heading of the passphrase section. */
  passphraseTitle: 'Passphrase',
  /** The lines shown before the passphrase prompts, by where the seed comes from. */
  passphraseExplanation: {
    seed:
      'A passphrase is required. It is never stored, not even on the card: with it the 24 words alone are useless, and if you forget it the backup is worthless.\n' +
      'Keep it apart from the paper with the words.\n',
    restore: 'Type the passphrase you used when this key was made. A different passphrase gives a different address.\n',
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
  /** Title of the box around the new address. */
  addressTitle: 'Your Safe owner address',
  /** Title of the box around the new Bitcoin address. */
  bitcoinAddressTitle: 'Your Bitcoin address',
  /** Shown on stderr under the address box, by where the key came from. */
  safeOwnerNote: {
    seed: 'Add this address as a Safe owner.',
    card: 'Add this address as a Safe owner.',
    restore:
      'Check that this is the owner address your Safe already has. If it is not, a word or the passphrase differs: ' +
      'do not use this card.',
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
  /** Title of the danger box that warns the card is about to be wiped, by why. */
  wipeWarningTitle: { lastTry: 'Final admin PIN try', blocked: 'Admin PIN blocked' },
  /** First line of the wipe warning, by why. */
  wipeWarningHead: {
    lastTry: 'This is the last admin PIN try. A wrong PIN wipes the OpenPGP app of this YubiKey:',
    blocked: 'The admin PIN is blocked. The card can only be used again once its OpenPGP app is wiped:',
  },
  /** Rest of the wipe warning, one entry per line. */
  wipeWarningBody: [
    'every OpenPGP key on it is deleted (signature, encryption and authentication),',
    'and both PINs go back to the factory values.',
  ],
  /** Starts the wipe warning line naming the key in the signature slot; its address follows. */
  wipeWarningKey: 'The signature slot holds the key of ',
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

/** The text of `ykwallet setup`, in the locale of the environment. */
export const SETUP_MESSAGES: typeof EN = localize<typeof EN>({ en: EN });

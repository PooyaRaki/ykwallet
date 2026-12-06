import type { PinReference } from '#src/protocol/openpgp/card.types.ts';
import type {
  PinState,
  KeyOrigin,
  NewPinRules,
  SettingCopy,
  SettingsPlan,
  KeySettingStepName,
} from '#src/features/setup/setup.types.ts';
import {
  PW1_MAX_LENGTH,
  PW1_MIN_LENGTH,
  PW3_MAX_LENGTH,
  PW3_MIN_LENGTH,
  DEFAULT_USER_PIN,
  DEFAULT_ADMIN_PIN,
} from '#src/protocol/openpgp/openpgp.constants.ts';

/**
 * Shown when every attempt of the key import or generation failed, by where the key is made. A generation whose
 * answer was lost (card unplugged) may still have replaced the key, so the card case does not claim there is none.
 */
export const KEY_ABANDONED_MESSAGE: Readonly<Record<KeyOrigin, string>> = {
  seed: 'No key was written. Destroy the seed phrase you wrote down; it is on no card.',
  card:
    'The key generation did not finish. The card may hold no key, or a new key it could not report; do not use it ' +
    'until setup is run again.',
};

/** Shown when the key read back from the card is not the one setup put there, by where the key is made. */
export const KEY_MISMATCH_MESSAGE: Readonly<Record<KeyOrigin, string>> = {
  seed:
    'The key on the card does not match the generated key. Destroy the seed phrase you wrote down, and do not use ' +
    'this card until setup is run again.',
  card: 'The key on the card does not match the key it generated. Do not use this card until setup is run again.',
};

/** Added to a failure before the key step when no PIN has changed yet. */
export const PINS_UNCHANGED_NOTE = 'The PINs on the card are unchanged, and no key was written.';

/**
 * Added to a failure after the KDF write and before a new PIN is set: writing the KDF-DO reset both PINs. The factory
 * PINs are public protocol defaults, not secrets.
 */
export const PINS_FACTORY_NOTE =
  `The PINs are now the factory defaults (user ${DEFAULT_USER_PIN}, admin ${DEFAULT_ADMIN_PIN}), ` +
  'and no key was written.';

/** Says what each PIN is now, by PIN and by state, for a failure once one PIN has changed. */
export const PIN_STATE_TEXT: Readonly<Record<PinReference, Readonly<Record<PinState, string>>>> = {
  user: { unchanged: 'unchanged', factory: `the factory default ${DEFAULT_USER_PIN}`, new: 'the new one' },
  admin: { unchanged: 'unchanged', factory: `the factory default ${DEFAULT_ADMIN_PIN}`, new: 'the new one' },
};

/** The steps of the card write, in order. */
export const WRITE_STEP = {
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
  touch: { name: 'touch policy', progress: 'Setting the touch policy to fixed…' },
  pinOnce: { name: 'PIN once', progress: 'Making the PIN valid for one signature…' },
} as const;

/** The settings check after a write that stopped early: only the key is checked, no setting is required. */
export const KEY_ONLY_CHECK: SettingsPlan = { enableKdf: false, setTouchFixed: false, setPinOnce: false };

/** UIF value of the signature key that setup writes: touch `fixed` (02), then the button feature byte (20). */
export const TOUCH_FIXED_UIF = Buffer.from([0x02, 0x20]);

/** PW status byte that setup writes to DO C4: PW1 is valid for one PSO:CDS. */
export const PIN_ONCE_STATUS = Buffer.from([0x00]);

/** Erases the screen and the scrollback, and homes the cursor. */
export const CLEAR_SCREEN = '\x1b[2J\x1b[3J\x1b[H';

/** The answer that lets setup destroy the key in the slot. */
export const OVERWRITE_ANSWER = 'overwrite';

/** The answer that says the seed is on paper. */
export const SEED_DONE_ANSWER = 'done';

/** Refusal when the overwrite answer is anything else. */
export const SETUP_ABORTED_MESSAGE = 'Setup aborted by user';

/** Title of the overwrite warning box. */
export const OVERWRITE_WARNING_TITLE = 'Key already on the card';

/** Start of the overwrite warning; the address of the key in the slot follows. */
export const OVERWRITE_WARNING_HEAD = 'The signature slot already holds a key: ';

/** Rest of the overwrite warning, one entry per line. */
export const OVERWRITE_WARNING_BODY: readonly string[] = [
  'Setup destroys it for good.',
  'A Safe that has this address as an owner loses this YubiKey as a signer.',
];

/** Prompt for the overwrite answer. */
export const OVERWRITE_PROMPT = 'Type "overwrite" to destroy this key and continue (anything else aborts): ';

/** Prompt for the seed backup answer. */
export const SEED_DONE_PROMPT = 'Type "done" once the 24 words are on paper: ';

/** Prompt for the admin PIN already on the card. */
export const ADMIN_PIN_PROMPT = 'YubiKey admin PIN: ';

/** Refusal for a typed admin PIN of the wrong length; it never shows what was typed. */
export const ADMIN_PIN_LENGTH_MESSAGE = `The admin PIN must be ${PW3_MIN_LENGTH} to ${PW3_MAX_LENGTH} bytes`;

/** How many times the key import or generation is tried in all before setup stops. */
export const MAX_KEY_WRITE_ATTEMPTS = 3;

/** How many times a refused PIN or passphrase entry may be typed in all before setup stops. */
export const MAX_ENTRY_ATTEMPTS = 3;

/** Starts the error once the last attempt of an entry is refused; the reason follows. */
export const TOO_MANY_ATTEMPTS_PREFIX = `Gave up after ${MAX_ENTRY_ATTEMPTS} failed attempts: `;

/** Prompt that asks whether to add a passphrase. */
export const PASSPHRASE_QUESTION = 'Add a passphrase?';

/** The mismatch refusal; it never shows what was typed. */
export const ENTRIES_DIFFER_MESSAGE = 'The two entries do not match';

/** Longest passphrase in bytes. */
export const PASSPHRASE_MAX_LENGTH = 256;

/** Refusal for a passphrase with a byte outside printable ASCII. */
export const PASSPHRASE_NOT_ASCII_MESSAGE =
  'The passphrase must be printable ASCII (letters, digits, symbols and spaces) so every wallet derives the same key';

/** Refusal for a passphrase of the wrong length. */
export const PASSPHRASE_LENGTH_MESSAGE = `The passphrase must be 1 to ${PASSPHRASE_MAX_LENGTH} bytes`;

/** Prompts for the passphrase, entered twice. */
export const PASSPHRASE_REQUEST = {
  prompt: 'Passphrase: ',
  repeatPrompt: 'Repeat the passphrase: ',
  label: 'Passphrase',
  maxBytes: PASSPHRASE_MAX_LENGTH,
} as const;

/** Heading of the passphrase section. */
export const PASSPHRASE_TITLE = 'Passphrase';

/** The two lines shown before the passphrase question. */
export const PASSPHRASE_EXPLANATION =
  'A passphrase is never stored, not even on the card: with it the 24 words alone are useless, and if you forget it the backup is worthless.\n' +
  'Keep it apart from the paper with the words.\n';

/** Title of the box around the seed words. */
export const SEED_TITLE = 'Recovery phrase (24 words)';

/** The note shown under the seed words. */
export const SEED_NOTE =
  'Write these 24 words down on paper, in order. Never type them into a computer or photograph them.\n' +
  'They are the only backup of the key, and the screen is cleared once you confirm.\n';

/** Heading shown before the settings questions. */
export const SETTINGS_TITLE = 'Card settings (nothing is written until the end)';

/** Heading shown before the card is written. */
export const WRITE_TITLE = 'Writing to the YubiKey';

/** One setting that can be offered. */
export const SETTING_COPY: Readonly<Record<'pinOnce', SettingCopy>> = {
  pinOnce: {
    question: 'Make the PIN valid for one signature only?',
    alreadyOn: 'PIN valid for one signature: already on',
  },
};

/** Shown in the settings when the card has no KDF yet: setup always turns it on, without asking. */
export const KDF_WILL_BE_ON = 'PIN hashing (KDF): will be turned on, so both PINs must be set again';

/** Shown in the settings when the card already has the KDF. */
export const KDF_ALREADY_ON = 'PIN hashing (KDF): already on';

/** Shown in the settings when the card's touch policy is not `fixed` yet: setup always sets it, without asking. */
export const TOUCH_WILL_BE_FIXED =
  'Touch for every signature: will be set to fixed (it cannot be turned off again without deleting the key)';

/** Shown in the settings when the card's touch policy is already `fixed`. */
export const TOUCH_ALREADY_FIXED = 'Touch for every signature: already fixed';

/** Rules for a new PIN, by which PIN it is. */
export const NEW_PIN_RULES: Readonly<Record<PinReference, NewPinRules>> = {
  user: { name: 'user PIN', minLength: PW1_MIN_LENGTH, maxLength: PW1_MAX_LENGTH, defaultPin: DEFAULT_USER_PIN },
  admin: { name: 'admin PIN', minLength: PW3_MIN_LENGTH, maxLength: PW3_MAX_LENGTH, defaultPin: DEFAULT_ADMIN_PIN },
};

/** Words per row of the seed grid. */
export const SEED_COLUMNS = 4;

/** Letters of the longest word of the English BIP-39 wordlist: the width of a word in the seed grid. */
export const MAX_WORD_LENGTH = 8;

/**
 * Stands in for a word while the seed grid is laid out as text, so no string ever holds a word of the seed. The words
 * are written over these NUL runs in the byte buffer that goes to the screen.
 */
export const SEED_WORD_SLOT: string = '\u0000'.repeat(MAX_WORD_LENGTH);

/** Internal error when the laid-out seed grid and the words do not line up; it never names a word. */
export const SEED_GRID_MISMATCH_MESSAGE = 'The seed grid does not fit the words';

/** Refusal when stderr is redirected: prompts and the seed phrase would go to a file or pipe instead of the screen. */
export const NOT_A_TERMINAL_MESSAGE =
  'yarn setup must write to a terminal, but its stderr is redirected to a file or pipe, where the seed phrase would ' +
  'end up; run it again without redirecting stderr';

/** Usage line of `yarn setup`, which takes no arguments. */
export const SETUP_USAGE = 'Usage: yarn setup';

/** Heading of the question that offers where the key is made. */
export const KEY_ORIGIN_TITLE = 'Where should the key be created?';

/** The two places the key can be made, shown once before the prompt. */
export const KEY_ORIGIN_OPTIONS =
  '  1) On this computer: you write down 24 words and can restore the key if the YubiKey is lost.\n' +
  "  2) On the YubiKey: the key never leaves the card. It can't be backed up; if the YubiKey is lost, this Safe " +
  'owner is gone.\n';

/** Prompt for the key origin answer. */
export const KEY_ORIGIN_PROMPT = 'Choose 1 or 2: ';

/** The key origin of each accepted answer. */
export const KEY_ORIGIN_ANSWERS: Readonly<Record<'1' | '2', KeyOrigin>> = { '1': 'seed', '2': 'card' };

/** Asked once more before the key is generated on the card. */
export const NO_BACKUP_QUESTION = 'Generate the key on the YubiKey? It cannot be backed up.';

/** Title of the box around the new address. */
export const ADDRESS_TITLE = 'Your Safe owner address';

/** Shown on stderr under the address box. */
export const SAFE_OWNER_NOTE = 'Add this address as a Safe owner.';

/** Starts the reminder of a `yarn sign` policy item the user chose to leave off. */
export const POLICY_REMINDER_PREFIX = 'Still off, so yarn sign refuses this card until it is on: ';

/** Follows the name of a chosen setting that does not read back as on after the write. */
export const SETTING_NOT_ON_SUFFIX = 'is not on after writing it';

/** What to do when a chosen setting reads back off. */
export const SETTING_NOT_ON_ADVICE = 'check the card with gpg --card-status before using it with yarn sign';

/** Starts the error of a write after the key import or generation that failed, or of a setting that reads back off. */
export const KEY_ON_CARD_PREFIX = 'The key is on the card, but ';

/** What to do after each write that follows the key import or generation fails. */
export const FAILED_STEP_ADVICE: Readonly<Record<KeySettingStepName, string>> = {
  fingerprint:
    'gpg and ykman may show the slot as empty or with the old fingerprint, though yarn sign can use the key; ' +
    'run setup again only if you accept a new key and address',
  'generation time': 'this is cosmetic',
  'touch policy': 'set it with ykman openpgp keys set-touch sig fixed',
  'PIN once': 'set it with gpg --card-edit, then admin and forcesig',
};

/** Converts the clock's milliseconds to the key creation time's seconds. */
export const MILLISECONDS_PER_SECOND = 1000;

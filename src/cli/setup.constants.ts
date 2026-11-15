import {
  DEFAULT_ADMIN_PIN,
  DEFAULT_USER_PIN,
  PW1_MAX_LENGTH,
  PW1_MIN_LENGTH,
  PW3_MAX_LENGTH,
  PW3_MIN_LENGTH,
} from '#src/openpgp/openpgp.constants.ts';
import type { PinReference } from '#src/types/card.types.ts';
import type { KeyOrigin, KeySettingStepName, NewPinRules, SettingCopy } from '#src/types/setup.types.ts';

/** Erases the screen and the scrollback, and homes the cursor. */
// biome-ignore lint/security/noSecrets: terminal escape sequences, not a secret.
export const CLEAR_SCREEN = '\x1b[2J\x1b[3J\x1b[H';

/** The answer that lets setup destroy the key in the slot. */
export const OVERWRITE_ANSWER = 'overwrite';

/** The answer that says the seed is on paper. */
export const SEED_DONE_ANSWER = 'done';

/** Refusal when the overwrite answer is anything else. */
export const SETUP_ABORTED_MESSAGE = 'Setup aborted by user';

/** Start of the overwrite warning; the address of the key in the slot follows. */
export const OVERWRITE_WARNING_HEAD = 'The signature slot already holds a key: ';

/** Rest of the overwrite warning. */
export const OVERWRITE_WARNING_BODY =
  'Setup destroys it for good. A Safe that has this address as an owner loses this YubiKey as a signer.\n';

/** Prompt for the overwrite answer. */
export const OVERWRITE_PROMPT = 'Type "overwrite" to destroy this key and continue (anything else aborts): ';

/** Prompt for the seed backup answer. */
export const SEED_DONE_PROMPT = 'Type "done" once the 24 words are on paper: ';

/** Prompt for the admin PIN already on the card. */
export const ADMIN_PIN_PROMPT = 'YubiKey admin PIN: ';

/** Refusal for a typed admin PIN of the wrong length; it never shows what was typed. */
export const ADMIN_PIN_LENGTH_MESSAGE = `The admin PIN must be ${PW3_MIN_LENGTH} to ${PW3_MAX_LENGTH} bytes`;

/** Prompt that asks whether to set a new user PIN. */
export const NEW_USER_PIN_QUESTION = 'Set a new user PIN?';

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

/** The two lines shown before the passphrase question. */
export const PASSPHRASE_EXPLANATION =
  'A passphrase is never stored, not even on the card: with it the 24 words alone are useless, and if you forget it the backup is worthless.\n' +
  'Keep it apart from the paper with the words.\n';

/** The note shown under the seed words. */
export const SEED_NOTE =
  'Write these 24 words down on paper, in order. Never type them into a computer or photograph them.\n' +
  'They are the only backup of the key, and the screen is cleared once you confirm.\n';

/** Shown before the settings questions. */
export const SETTINGS_INTRO = 'Card settings (nothing is written until the end):\n';

/** One setting that can be offered. */
export const SETTING_COPY = {
  kdf: {
    question: 'Hash the PIN on the computer before it crosses USB (KDF, iterated-salted S2K with SHA-256)?',
    alreadyOn: 'PIN hashing (KDF): already on',
  },
  touch: {
    question: 'Require a touch for every signature, fixed? It cannot be turned off again without deleting the key.',
    alreadyOn: 'Touch for every signature: already on',
  },
  pinOnce: {
    question: 'Make the PIN valid for one signature only?',
    alreadyOn: 'PIN valid for one signature: already on',
  },
} as const satisfies Record<'kdf' | 'touch' | 'pinOnce', SettingCopy>;

/** Rules for a new PIN, by which PIN it is. */
export const NEW_PIN_RULES: Readonly<Record<PinReference, NewPinRules>> = {
  user: { name: 'user PIN', minLength: PW1_MIN_LENGTH, maxLength: PW1_MAX_LENGTH, defaultPin: DEFAULT_USER_PIN },
  admin: { name: 'admin PIN', minLength: PW3_MIN_LENGTH, maxLength: PW3_MAX_LENGTH, defaultPin: DEFAULT_ADMIN_PIN },
};

/** Words per row of the seed grid. */
export const SEED_COLUMNS = 4;

/** Usage line of `bun setup`, which takes no arguments. */
export const SETUP_USAGE = 'Usage: bun setup';

/** Asked after a failed key import or generation, by where the key is made. */
export const RETRY_KEY_QUESTION: Readonly<Record<KeyOrigin, string>> = {
  seed: 'Retry the import?',
  card: 'Retry the key generation?',
};

/** The question that offers where the key is made, shown once before the prompt. */
export const KEY_ORIGIN_QUESTION =
  'Where should the key be created?\n' +
  '  1) On this computer: you write down 24 words and can restore the key if the YubiKey is lost.\n' +
  "  2) On the YubiKey: the key never leaves the card. It can't be backed up; if the YubiKey is lost, this Safe " +
  'owner is gone.\n';

/** Prompt for the key origin answer. */
export const KEY_ORIGIN_PROMPT = 'Choose 1 or 2: ';

/** The key origin of each accepted answer. */
export const KEY_ORIGIN_ANSWERS = { '1': 'seed', '2': 'card' } as const satisfies Record<string, KeyOrigin>;

/** Asked once more before the key is generated on the card. */
export const NO_BACKUP_QUESTION = 'Generate the key on the YubiKey? It cannot be backed up.';

/** Shown on stderr after the address. */
export const SAFE_OWNER_NOTE = 'Add this address as a Safe owner.\n';

/** Starts the reminder of a `bun sign` policy item the user chose to leave off. */
export const POLICY_REMINDER_PREFIX = 'Still off, so bun sign refuses this card until it is on: ';

/** Follows the name of a chosen setting that does not read back as on after the write. */
export const SETTING_NOT_ON_SUFFIX = 'is not on after writing it';

/** What to do when a chosen setting reads back off. */
export const SETTING_NOT_ON_ADVICE = 'check the card with gpg --card-status before using it with bun sign';

/** Starts the error of a write after the key import or generation that failed, or of a setting that reads back off. */
export const KEY_ON_CARD_PREFIX = 'The key is on the card, but ';

/** What to do after each write that follows the key import or generation fails. */
export const FAILED_STEP_ADVICE: Readonly<Record<KeySettingStepName, string>> = {
  fingerprint:
    'gpg and ykman may show the slot as empty or with the old fingerprint, though bun sign can use the key; ' +
    'run setup again only if you accept a new key and address',
  'generation time': 'this is cosmetic',
  'touch policy': 'set it with ykman openpgp keys set-touch sig fixed',
  'PIN once': 'set it with gpg --card-edit, then admin and forcesig',
};

/** Converts the clock's milliseconds to the key creation time's seconds. */
export const MILLISECONDS_PER_SECOND = 1000;

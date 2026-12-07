import type { PinReference } from '#src/protocol/openpgp/card.types.ts';
import type { KeyOrigin, NewPinRules, SettingsPlan } from '#src/features/setup/setup.types.ts';
import {
  PW1_MAX_LENGTH,
  PW1_MIN_LENGTH,
  PW3_MAX_LENGTH,
  PW3_MIN_LENGTH,
  DEFAULT_USER_PIN,
  DEFAULT_ADMIN_PIN,
} from '#src/protocol/openpgp/openpgp.constants.ts';

/** The settings check after a write that stopped early: only the key is checked, no setting is required. */
export const KEY_ONLY_CHECK: SettingsPlan = { enableKdf: false, setTouchFixed: false, setPinOnce: false };

/** UIF value of the signature key that setup writes: touch `fixed` (02), then the button feature byte (20). */
export const TOUCH_FIXED_UIF = Buffer.from([0x02, 0x20]);

/** PW status byte that setup writes to DO C4: PW1 is valid for one PSO:CDS. */
export const PIN_ONCE_STATUS = Buffer.from([0x00]);

/** Erases the screen and the scrollback, and homes the cursor. */
export const CLEAR_SCREEN = '\x1b[2J\x1b[3J\x1b[H';

/** How many times the key import or generation is tried in all before setup stops. */
export const MAX_KEY_WRITE_ATTEMPTS = 3;

/** How many times a refused PIN or passphrase entry may be typed in all before setup stops. */
export const MAX_ENTRY_ATTEMPTS = 3;

/** Longest passphrase in bytes. */
export const PASSPHRASE_MAX_LENGTH = 256;

/** Rules for a new PIN, by which PIN it is. */
export const NEW_PIN_RULES: Readonly<Record<PinReference, NewPinRules>> = {
  user: { minLength: PW1_MIN_LENGTH, maxLength: PW1_MAX_LENGTH, defaultPin: DEFAULT_USER_PIN },
  admin: { minLength: PW3_MIN_LENGTH, maxLength: PW3_MAX_LENGTH, defaultPin: DEFAULT_ADMIN_PIN },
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

/** The key origin of each accepted answer. */
export const KEY_ORIGIN_ANSWERS: Readonly<Record<'1' | '2' | '3', KeyOrigin>> = {
  '1': 'seed',
  '2': 'card',
  '3': 'restore',
};

/** Converts the clock's milliseconds to the key creation time's seconds. */
export const MILLISECONDS_PER_SECOND = 1000;

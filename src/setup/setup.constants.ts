import { DEFAULT_ADMIN_PIN, DEFAULT_USER_PIN } from '#src/openpgp/openpgp.constants.ts';
import type { PinReference } from '#src/types/card.types.ts';
import type { KeyOrigin, PinState, SettingsPlan, WriteStep } from '#src/types/setup.types.ts';

/** Entropy of the mnemonic in bytes: 32 bytes (256 bits) give 24 words. */
export const MNEMONIC_ENTROPY_BYTES = 32;

/** BIP-44 path of the Ethereum signing key (first account, first address). */
export const DERIVATION_PATH = "m/44'/60'/0'/0/0";

/**
 * Shown when the user stops retrying a failed key import or generation, by where the key is made. A generation whose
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
export const PIN_STATE_TEXT = {
  user: { unchanged: 'unchanged', factory: `the factory default ${DEFAULT_USER_PIN}`, new: 'the new one' },
  admin: { unchanged: 'unchanged', factory: `the factory default ${DEFAULT_ADMIN_PIN}`, new: 'the new one' },
} as const satisfies Record<PinReference, Record<PinState, string>>;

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
} as const satisfies Record<string, WriteStep>;

/** The settings check after a write that stopped early: only the key is checked, no setting is required. */
export const KEY_ONLY_CHECK: SettingsPlan = { enableKdf: false, setTouchFixed: false, setPinOnce: false };

/** UIF value of the signature key that setup writes: touch `fixed` (02), then the button feature byte (20). */
export const TOUCH_FIXED_UIF = Buffer.from([0x02, 0x20]);

/** PW status byte that setup writes to DO C4: PW1 is valid for one PSO:CDS. */
export const PIN_ONCE_STATUS = Buffer.from([0x00]);

import type { NewPinRules, FirmwareVersion } from '#src/core/card/card.types.ts';
import type { TouchPolicy, PinReference } from '#src/core/openpgp/openpgp.types.ts';
import {
  PW1_MAX_LENGTH,
  PW1_MIN_LENGTH,
  PW3_MAX_LENGTH,
  PW3_MIN_LENGTH,
  DEFAULT_USER_PIN,
  DEFAULT_ADMIN_PIN,
} from '#src/core/openpgp/openpgp.constants.ts';

/** Yubico vendor command GET VERSION, sent to the selected OpenPGP application. */
export const GET_VERSION_COMMAND = {
  /** Instruction byte. */
  INS: 0xf1,
  /** P1/P2. */
  PARAMS: [0x00, 0x00],
} as const;

/** Length in bytes of the GET VERSION response (major, minor, patch). */
export const FIRMWARE_VERSION_LENGTH = 3;

/** First firmware not affected by EUCLEAK (YSA-2024-03). */
export const MIN_SAFE_FIRMWARE: FirmwareVersion = { major: 5, minor: 7, patch: 0 };

/** First firmware with KDF-DO support; from here on the card must report F9, or we refuse to send the PIN. */
export const MIN_KDF_FIRMWARE: FirmwareVersion = { major: 5, minor: 2, patch: 0 };

/** Touch policies that require a touch for every signature. */
export const REQUIRED_TOUCH_POLICIES: readonly TouchPolicy[] = ['on', 'fixed'];

/** Rules for a new PIN, by which PIN it is. */
export const NEW_PIN_RULES: Readonly<Record<PinReference, NewPinRules>> = {
  user: { minLength: PW1_MIN_LENGTH, maxLength: PW1_MAX_LENGTH, defaultPin: DEFAULT_USER_PIN },
  admin: { minLength: PW3_MIN_LENGTH, maxLength: PW3_MAX_LENGTH, defaultPin: DEFAULT_ADMIN_PIN },
};

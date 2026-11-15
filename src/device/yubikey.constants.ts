import type { TouchPolicy } from '#src/protocol/openpgp/card.types.ts';
import type { ReaderTiming, FirmwareVersion } from '#src/device/yubikey.types.ts';

/** Production reader wait timings: up to 15 s for a YubiKey to appear, then 750 ms more to collect any others. */
export const DEFAULT_READER_TIMING: ReaderTiming = { timeoutMs: 15_000, settleMs: 750 };

/** PC/SC reader names matching this are treated as YubiKeys. */
export const READER_NAME_PATTERN = /yubi/iu;

/** Maximum response length passed to the PC/SC transmit call. */
export const MAX_RESPONSE_LENGTH = 4096;

/** Error message shown when no YubiKey shows up in time. */
export const NOT_FOUND_MESSAGE = 'No YubiKey found. Run: gpgconf --kill scdaemon';

/** Error message shown when YubiKeys were found but none could be read. */
export const NO_USABLE_MESSAGE = 'No usable YubiKey found. If gpg is running, run: gpgconf --kill scdaemon';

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

/** Error message for a card whose signature slot holds no key. */
export const EMPTY_SLOT_MESSAGE = 'Signature slot is empty (run yarn setup first)';

import type { ReaderTiming } from '../types/yubikey.types.ts';

/** How long to wait for a YubiKey to appear before giving up. */
export const CONNECT_TIMEOUT_MS = 15_000;

/** After the first YubiKey shows up, how long to keep collecting further ones. */
export const DISCOVERY_SETTLE_MS = 750;

/** Production reader wait timings. */
export const DEFAULT_READER_TIMING: ReaderTiming = { timeoutMs: CONNECT_TIMEOUT_MS, settleMs: DISCOVERY_SETTLE_MS };

/** PC/SC reader names matching this are treated as YubiKeys. */
export const READER_NAME_PATTERN = /yubi/iu;

/** Maximum response length passed to the PC/SC transmit call. */
export const MAX_RESPONSE_LENGTH = 4096;

/** Error message shown when no YubiKey shows up in time. */
export const NOT_FOUND_MESSAGE = 'No YubiKey found. Run: gpgconf --kill scdaemon';

/** Error message shown when YubiKeys were found but none could be read. */
export const NO_USABLE_MESSAGE = 'No usable YubiKey found. If gpg is running, run: gpgconf --kill scdaemon';

/** How long to wait for a YubiKey to appear before giving up. */
export const CONNECT_TIMEOUT_MS = 15_000;

/** PC/SC reader names matching this are treated as YubiKeys. */
export const READER_NAME_PATTERN = /yubi/iu;

/** Maximum response length passed to the PC/SC transmit call. */
export const MAX_RESPONSE_LENGTH = 4096;

/** Error message shown when no YubiKey shows up in time. */
export const NOT_FOUND_MESSAGE = 'No YubiKey found. Run: gpgconf --kill scdaemon';

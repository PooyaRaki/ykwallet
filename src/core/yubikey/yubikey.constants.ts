import type { ReaderTiming } from '#src/core/yubikey/yubikey.types.ts';

/** Production reader wait timings: up to 15 s for a YubiKey to appear, then 750 ms more to collect any others. */
export const DEFAULT_READER_TIMING: ReaderTiming = { timeoutMs: 15_000, settleMs: 750 };

/** PC/SC reader names matching this are treated as YubiKeys. */
export const READER_NAME_PATTERN = /yubi/iu;

/** Maximum response length passed to the PC/SC transmit call. */
export const MAX_RESPONSE_LENGTH = 4096;

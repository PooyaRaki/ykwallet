import type { ReaderTiming } from '#src/core/yubikey/yubikey.types.ts';

/** Production reader wait timings: up to 7 s for a YubiKey to appear, then 750 ms more to collect any others. */
export const DEFAULT_READER_TIMING: ReaderTiming = { timeoutMs: 7000, settleMs: 750 };

/** PC/SC reader names matching this are treated as YubiKeys. */
export const READER_NAME_PATTERN = /yubi/iu;

import type { ReaderTiming } from '#src/core/yubikey/yubikey.types.ts';

/** Production reader wait timings: up to 5 s for a YubiKey to appear. */
export const DEFAULT_READER_TIMING: ReaderTiming = { timeoutMs: 5000 };

/** PC/SC reader names matching this are treated as YubiKeys. */
export const READER_NAME_PATTERN = /yubi/iu;

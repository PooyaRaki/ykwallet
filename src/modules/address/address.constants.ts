import type { OptionTypes } from '#src/core/router/router.types.ts';

/** Length of the random challenge the card signs, in bytes: PSO:CDS takes a 32-byte hash. */
export const CHALLENGE_BYTES = 32;

/** The path that reaches `ykwallet address`, for the `--help` hint of an argument error. */
export const ADDRESS_PATH: readonly string[] = ['address'];

/** The options `ykwallet address` declares: none. */
export const ADDRESS_OPTIONS: OptionTypes = {};

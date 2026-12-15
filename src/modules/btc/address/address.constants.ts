import type { OptionTypes } from '#src/core/router/router.types.ts';

/** Length of the random challenge the card signs, in bytes: INTERNAL AUTHENTICATE takes a 32-byte digest here. */
export const CHALLENGE_BYTES = 32;

/** The path that reaches `ykwallet btc address`, for the `--help` hint of an argument error. */
export const BTC_ADDRESS_PATH: readonly string[] = ['btc', 'address'];

/** The options `ykwallet btc address` declares: none. */
export const BTC_ADDRESS_OPTIONS: OptionTypes = {};

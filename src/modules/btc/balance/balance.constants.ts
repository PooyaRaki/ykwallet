import type { OptionTypes } from '#src/core/router/router.types.ts';

/** The path that reaches `ykwallet btc balance`, for the `--help` hint of an argument error. */
export const BTC_BALANCE_PATH: readonly string[] = ['btc', 'balance'];

/** The options `ykwallet btc balance` declares: none. */
export const BTC_BALANCE_OPTIONS: OptionTypes = {};

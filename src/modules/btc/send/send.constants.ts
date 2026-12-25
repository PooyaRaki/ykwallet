import type { OptionTypes } from '#src/core/router/router.types.ts';

/** The path that reaches `ykwallet btc send`, for the `--help` hint of an argument error. */
export const BTC_SEND_PATH: readonly string[] = ['btc', 'send'];

/** The options `ykwallet btc send` declares. */
export const BTC_SEND_OPTIONS: OptionTypes = { 'fee-rate': 'string' };

/** The amount word that sends everything confirmed. */
export const MAX_AMOUNT = 'max';

/** A fee rate as typed: a plain decimal number of sat/vB. */
export const FEE_RATE_PATTERN = /^\d+(?:\.\d+)?$/u;

/**
 * The highest server estimate used without `--fee-rate`, in sat/vB: far above the usual market, so for an
 * estimate over it the user must give the rate.
 */
export const MAX_ESTIMATED_FEE_RATE = 1000;

/** The HTTP statuses of an answer that refuses the request itself. */
export const HTTP_CLIENT_ERROR = { FIRST: 400, LAST: 499 } as const;

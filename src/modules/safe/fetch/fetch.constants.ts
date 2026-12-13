import type { OptionTypes } from '#src/core/router/router.types.ts';

/** The path that reaches `ykwallet safe fetch`, for the `--help` hint of an argument error. */
export const FETCH_PATH: readonly string[] = ['safe', 'fetch'];

/** The options `ykwallet safe fetch` declares. */
export const FETCH_OPTIONS: OptionTypes = { 'chain-id': 'string' };

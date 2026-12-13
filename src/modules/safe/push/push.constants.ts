import type { OptionTypes } from '#src/core/router/router.types.ts';

/** The path that reaches `ykwallet safe push`, for the `--help` hint of an argument error. */
export const PUSH_PATH: readonly string[] = ['safe', 'push'];

/** The options `ykwallet safe push` declares: none. */
export const PUSH_OPTIONS: OptionTypes = {};

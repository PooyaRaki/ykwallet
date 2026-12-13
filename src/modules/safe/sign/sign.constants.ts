import type { OptionTypes } from '#src/core/router/router.types.ts';

/** The path that reaches `ykwallet safe sign`, for the `--help` hint of an argument error. */
export const SIGN_PATH: readonly string[] = ['safe', 'sign'];

/** The options `ykwallet safe sign` declares. */
export const SIGN_OPTIONS: OptionTypes = { signer: 'string', 'chain-id': 'string', 'i-accept-old-firmware': 'boolean' };

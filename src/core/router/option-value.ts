import type { ParsedOptions } from '#src/core/router/router.types.ts';

/**
 * Reads the value of a flag that takes one, once `optionsSchema` has checked it has one.
 *
 * @param {ParsedOptions} options - The options as read and checked.
 * @param {string} flag - The flag with its dashes (`--signer`).
 *
 * @returns {string | undefined} Its value, or `undefined` when the flag was not given.
 */
export function stringOption(options: ParsedOptions, flag: string): string | undefined {
  const value = options[flag];
  return typeof value === 'string' ? value : undefined;
}

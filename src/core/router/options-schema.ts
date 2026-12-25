import { z } from 'zod';
import { ROUTER_MESSAGES } from '#src/core/router/router.messages.ts';
import type { OptionTypes, ParsedOptions } from '#src/core/router/router.types.ts';

/**
 * Finds what is wrong with one flag as typed, if anything.
 *
 * @param {string} flag - The flag with its dashes (`--signer`).
 * @param {string | true} value - Its value, or `true` when it was given none.
 * @param {OptionTypes} types - The options the command declares.
 * @param {readonly string[]} path - The command's path, for the `--help` hint.
 *
 * @returns {string | undefined} The error message, or `undefined` when the flag is valid.
 */
function flagIssue(
  flag: string,
  value: string | true,
  types: OptionTypes,
  path: readonly string[],
): string | undefined {
  const name = flag.slice(2);
  // Only the table's own names: `types.constructor` is inherited, not declared.
  const type = flag.startsWith('--') && Object.hasOwn(types, name) ? types[name] : undefined;
  if (type === undefined) {
    return ROUTER_MESSAGES.unknownOption(flag, path);
  }
  if (type === 'string' && value === true) {
    return ROUTER_MESSAGES.missingValue(flag, path);
  }
  if (type === 'boolean' && value !== true) {
    return ROUTER_MESSAGES.unexpectedValue(flag, path);
  }
  return undefined;
}

/**
 * Builds the schema of a command's options as read: every flag must be one the command declares, a flag that takes a
 * value must have one, and a flag that takes none must have none.
 *
 * @param {readonly string[]} path - The command's path, for the `--help` hint of an error.
 * @param {OptionTypes} types - The options the command declares, keyed by the long flag without its dashes.
 *
 * @returns {z.ZodType<ParsedOptions, ParsedOptions>} The schema; it returns the options unchanged when they are valid.
 */
export function optionsSchema(path: readonly string[], types: OptionTypes): z.ZodType<ParsedOptions, ParsedOptions> {
  return z.record(z.string(), z.union([z.string(), z.literal(true)])).superRefine((options, context) => {
    for (const [flag, value] of Object.entries(options)) {
      const message = flagIssue(flag, value, types, path);
      if (message !== undefined) {
        context.addIssue({ code: 'custom', message });
        return;
      }
    }
  });
}

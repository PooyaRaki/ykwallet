import { z } from 'zod';
import { optionsSchema } from '#src/core/router/options-schema.ts';
import { CONFIG_OPTIONS } from '#src/modules/config/config.constants.ts';
import { CONFIG_COMMAND_MESSAGES } from '#src/modules/config/config.messages.ts';

/**
 * The arguments of a `ykwallet config` command: none at all, so a word or an unknown flag is refused.
 *
 * @param {readonly string[]} path - The words that reach the command, for the usage line and the `--help` hint.
 *
 * @returns {z.ZodType<undefined>} The schema, which reads to nothing.
 */
export function noArgumentsSchema(path: readonly string[]): z.ZodType<undefined> {
  const message = CONFIG_COMMAND_MESSAGES.noArguments(CONFIG_COMMAND_MESSAGES.usage(path.join(' ')));
  return z
    .object({ options: optionsSchema(path, CONFIG_OPTIONS), positionals: z.array(z.string()).max(0, { message }) })
    .transform((): undefined => undefined);
}

import { z } from 'zod';
import { optionsSchema } from '#src/core/router/options-schema.ts';
import { VERSION_MESSAGES } from '#src/modules/version/version.messages.ts';
import { VERSION_OPTIONS } from '#src/modules/version/version.constants.ts';

/** The arguments of `ykwallet --version`: no option and no positional. */
export const versionArgumentsSchema: z.ZodType<unknown> = z.object({
  options: optionsSchema([], VERSION_OPTIONS),
  positionals: z.array(z.string()).max(0, { message: VERSION_MESSAGES.noArguments }),
});

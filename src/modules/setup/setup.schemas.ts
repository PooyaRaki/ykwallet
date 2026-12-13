import { z } from 'zod';
import { optionsSchema } from '#src/core/router/options-schema.ts';
import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';
import { SETUP_PATH, SETUP_OPTIONS } from '#src/modules/setup/setup.constants.ts';

/** The arguments of `ykwallet setup`: none. */
export const setupArgumentsSchema: z.ZodType<unknown> = z.object({
  options: optionsSchema(SETUP_PATH, SETUP_OPTIONS),
  positionals: z.array(z.string()).max(0, { message: SETUP_MESSAGES.usage }),
});

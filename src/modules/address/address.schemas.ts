import { z } from 'zod';
import { optionsSchema } from '#src/core/router/options-schema.ts';
import { ADDRESS_MESSAGES } from '#src/modules/address/address.messages.ts';
import { ADDRESS_PATH, ADDRESS_OPTIONS } from '#src/modules/address/address.constants.ts';

/** The arguments of `ykwallet address`: none. */
export const addressArgumentsSchema: z.ZodType<unknown> = z.object({
  options: optionsSchema(ADDRESS_PATH, ADDRESS_OPTIONS),
  positionals: z.array(z.string()).max(0, { message: ADDRESS_MESSAGES.noArguments(ADDRESS_MESSAGES.usage) }),
});

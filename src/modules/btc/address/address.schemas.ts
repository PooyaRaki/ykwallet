import { z } from 'zod';
import { optionsSchema } from '#src/core/router/options-schema.ts';
import { BTC_ADDRESS_MESSAGES } from '#src/modules/btc/address/address.messages.ts';
import { BTC_ADDRESS_PATH, BTC_ADDRESS_OPTIONS } from '#src/modules/btc/address/address.constants.ts';

/** The arguments of `ykwallet btc address`: none. */
export const btcAddressArgumentsSchema: z.ZodType<unknown> = z.object({
  options: optionsSchema(BTC_ADDRESS_PATH, BTC_ADDRESS_OPTIONS),
  positionals: z.array(z.string()).max(0, { message: BTC_ADDRESS_MESSAGES.noArguments(BTC_ADDRESS_MESSAGES.usage) }),
});

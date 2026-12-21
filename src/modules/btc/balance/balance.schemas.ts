import { z } from 'zod';
import { optionsSchema } from '#src/core/router/options-schema.ts';
import { BTC_BALANCE_MESSAGES } from '#src/modules/btc/balance/balance.messages.ts';
import { BTC_BALANCE_PATH, BTC_BALANCE_OPTIONS } from '#src/modules/btc/balance/balance.constants.ts';

/** The arguments of `ykwallet btc balance`: none. */
export const btcBalanceArgumentsSchema: z.ZodType<unknown> = z.object({
  options: optionsSchema(BTC_BALANCE_PATH, BTC_BALANCE_OPTIONS),
  positionals: z.array(z.string()).max(0, { message: BTC_BALANCE_MESSAGES.noArguments(BTC_BALANCE_MESSAGES.usage) }),
});

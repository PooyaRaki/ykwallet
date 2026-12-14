import { z } from 'zod';
import { stringOption } from '#src/core/router/option-value.ts';
import { optionsSchema } from '#src/core/router/options-schema.ts';
import { FETCH_MESSAGES } from '#src/modules/safe/fetch/fetch.messages.ts';
import type { TransactionRequest } from '#src/modules/safe/api/api.types.ts';
import { transactionRequest } from '#src/modules/safe/fetch/transaction-request.ts';
import { FETCH_PATH, FETCH_OPTIONS } from '#src/modules/safe/fetch/fetch.constants.ts';

/** The arguments of `ykwallet safe fetch`: one safeTxHash and a required `--chain-id`. */
export const fetchArgumentsSchema: z.ZodType<TransactionRequest> = z
  .object({ options: optionsSchema(FETCH_PATH, FETCH_OPTIONS), positionals: z.array(z.string()) })
  .transform(({ options, positionals }, context) => {
    const [hash, ...extra] = positionals;
    if (hash === undefined || extra.length > 0) {
      context.addIssue({ code: 'custom', message: FETCH_MESSAGES.oneHash(FETCH_MESSAGES.usage) });
      return z.NEVER;
    }
    const chainIdText = stringOption(options, '--chain-id');
    if (chainIdText === undefined) {
      context.addIssue({ code: 'custom', message: FETCH_MESSAGES.noChainId(FETCH_MESSAGES.usage) });
      return z.NEVER;
    }
    return transactionRequest(hash, chainIdText, context) ?? z.NEVER;
  });

import { z } from 'zod';
import { fieldValue } from '#src/core/router/field-value.ts';
import { stringOption } from '#src/core/router/option-value.ts';
import { hash32Schema } from '#src/core/crypto/crypto.schemas.ts';
import { chainIdSchema } from '#src/core/config/config.schemas.ts';
import { optionsSchema } from '#src/core/router/options-schema.ts';
import { FETCH_MESSAGES } from '#src/modules/safe/fetch/fetch.messages.ts';
import type { TransactionRequest } from '#src/modules/safe/api/api.types.ts';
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
    const safeTxHash = fieldValue(hash32Schema, hash, 'safeTxHash', context);
    const chainId = fieldValue(chainIdSchema, chainIdText, '--chain-id', context);
    return safeTxHash === undefined || chainId === undefined ? z.NEVER : { safeTxHash, chainId };
  });

import { z } from 'zod';
import { fieldValue } from '#src/core/router/field-value.ts';
import { hash32Schema } from '#src/core/crypto/crypto.schemas.ts';
import { optionsSchema } from '#src/core/router/options-schema.ts';
import { signatureSchema } from '#src/modules/safe/api/api.schemas.ts';
import { PUSH_MESSAGES } from '#src/modules/safe/push/push.messages.ts';
import type { SignatureRequest } from '#src/modules/safe/api/api.types.ts';
import { PUSH_PATH, PUSH_OPTIONS } from '#src/modules/safe/push/push.constants.ts';

/** The arguments of `ykwallet safe push`: no option, then a safeTxHash and a signature. */
export const pushArgumentsSchema: z.ZodType<SignatureRequest> = z
  .object({ options: optionsSchema(PUSH_PATH, PUSH_OPTIONS), positionals: z.array(z.string()) })
  .transform(({ positionals }, context) => {
    const [hash, signature, ...extra] = positionals;
    if (hash === undefined || signature === undefined || extra.length > 0) {
      context.addIssue({ code: 'custom', message: PUSH_MESSAGES.twoArguments(PUSH_MESSAGES.usage) });
      return z.NEVER;
    }
    const safeTxHash = fieldValue(hash32Schema, hash, 'safeTxHash', context);
    const parsedSignature = fieldValue(signatureSchema, signature, 'signature', context);
    return safeTxHash === undefined || parsedSignature === undefined
      ? z.NEVER
      : { safeTxHash, signature: parsedSignature };
  });

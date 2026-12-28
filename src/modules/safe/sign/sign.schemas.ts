import { z } from 'zod';
import { fieldValue } from '#src/core/router/field-value.ts';
import { stringOption } from '#src/core/router/option-value.ts';
import { optionsSchema } from '#src/core/router/options-schema.ts';
import { SIGN_MESSAGES } from '#src/modules/safe/sign/sign.messages.ts';
import type { CliArguments } from '#src/modules/safe/sign/sign.types.ts';
import { addressSchema } from '#src/shared/validation/validation.schemas.ts';
import { transactionSource } from '#src/modules/safe/sign/transaction-source.ts';
import { SIGN_PATH, SIGN_OPTIONS } from '#src/modules/safe/sign/sign.constants.ts';

/**
 * The arguments of `ykwallet safe sign`: at most one transaction JSON or safeTxHash, an optional `--chain-id` with
 * a hash only, an optional `--signer` address and the old-firmware override.
 */
export const signArgumentsSchema: z.ZodType<CliArguments> = z
  .object({ options: optionsSchema(SIGN_PATH, SIGN_OPTIONS), positionals: z.array(z.string()) })
  .transform(({ options, positionals }, context) => {
    const [transaction, ...extra] = positionals;
    if (transaction === '' || extra.length > 0) {
      context.addIssue({ code: 'custom', message: SIGN_MESSAGES.oneTransaction(SIGN_MESSAGES.usage) });
      return z.NEVER;
    }
    const source = transactionSource(transaction, stringOption(options, '--chain-id'), context);
    const signerText = stringOption(options, '--signer');
    const signer = signerText === undefined ? undefined : fieldValue(addressSchema, signerText, '--signer', context);
    if (source === undefined || (signerText !== undefined && signer === undefined)) {
      return z.NEVER;
    }
    return { source, signer, acceptOldFirmware: options['--i-accept-old-firmware'] === true };
  });

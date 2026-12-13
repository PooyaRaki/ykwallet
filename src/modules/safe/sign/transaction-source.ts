import type { z } from 'zod';
import { fieldValue } from '#src/core/router/field-value.ts';
import { hash32Schema } from '#src/core/crypto/crypto.schemas.ts';
import { chainIdSchema } from '#src/core/config/config.schemas.ts';
import { SIGN_MESSAGES } from '#src/modules/safe/sign/sign.messages.ts';
import type { TransactionSource } from '#src/modules/safe/sign/sign.types.ts';

/**
 * Works out where the transaction comes from: a safeTxHash with `--chain-id` (fetched from the service), the
 * transaction JSON, or nothing (the user is asked). Adds an issue for a hash without `--chain-id` or `--chain-id`
 * without a hash.
 *
 * @param {string | undefined} transaction - The positional argument, if any.
 * @param {string | undefined} chainId - The value of `--chain-id`, if given.
 * @param {z.RefinementCtx} context - The arguments schema's context, which collects an issue.
 *
 * @returns {TransactionSource | undefined} The source, or `undefined` once an issue is added.
 */
export function transactionSource(
  transaction: string | undefined,
  chainId: string | undefined,
  context: z.RefinementCtx,
): TransactionSource | undefined {
  const hash = hash32Schema.safeParse(transaction);
  if (hash.success) {
    if (chainId === undefined) {
      context.addIssue({ code: 'custom', message: SIGN_MESSAGES.noChainId(SIGN_MESSAGES.usage) });
      return undefined;
    }
    const parsedChainId = fieldValue(chainIdSchema, chainId, '--chain-id', context);
    return parsedChainId === undefined
      ? undefined
      : { kind: 'service', request: { safeTxHash: hash.data, chainId: parsedChainId } };
  }
  if (chainId !== undefined) {
    context.addIssue({ code: 'custom', message: SIGN_MESSAGES.chainIdWithJson(SIGN_MESSAGES.usage) });
    return undefined;
  }
  return transaction === undefined ? { kind: 'ask' } : { kind: 'json', json: transaction };
}

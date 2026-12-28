import type { z } from 'zod';
import type { Hex } from 'viem';
import { fieldValue } from '#src/core/router/field-value.ts';
import { hash32Schema } from '#src/core/crypto/crypto.schemas.ts';
import { chainIdSchema } from '#src/core/config/config.schemas.ts';
import { SIGN_MESSAGES } from '#src/modules/safe/sign/sign.messages.ts';
import type { TransactionSource } from '#src/modules/safe/sign/sign.types.ts';

/**
 * Builds the source of a transaction to fetch by its safeTxHash.
 *
 * @param {Hex} safeTxHash - The safeTxHash given, already valid.
 * @param {string | undefined} chainIdText - The value of `--chain-id`, if given: the chain the transaction must be on.
 * @param {z.RefinementCtx} context - The arguments schema's context, which collects an issue.
 *
 * @returns {TransactionSource | undefined} The service source, or `undefined` once an issue is added.
 */
function serviceSource(
  safeTxHash: Hex,
  chainIdText: string | undefined,
  context: z.RefinementCtx,
): TransactionSource | undefined {
  if (chainIdText === undefined) {
    return { kind: 'service', request: { safeTxHash, chainId: undefined } };
  }
  const chainId = fieldValue(chainIdSchema, chainIdText, '--chain-id', context);
  return chainId === undefined ? undefined : { kind: 'service', request: { safeTxHash, chainId } };
}

/**
 * Works out where the transaction comes from: a safeTxHash (fetched from the service), the transaction JSON, or
 * nothing (the user is asked). Adds an issue for an invalid `--chain-id`, or one without a hash.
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
    return serviceSource(hash.data, chainId, context);
  }
  if (chainId !== undefined) {
    context.addIssue({ code: 'custom', message: SIGN_MESSAGES.chainIdWithJson(SIGN_MESSAGES.usage) });
    return undefined;
  }
  return transaction === undefined ? { kind: 'ask' } : { kind: 'json', json: transaction };
}

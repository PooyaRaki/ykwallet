import type { z } from 'zod';
import { fieldValue } from '#src/core/router/field-value.ts';
import { hash32Schema } from '#src/core/crypto/crypto.schemas.ts';
import { chainIdSchema } from '#src/core/config/config.schemas.ts';
import type { TransactionRequest } from '#src/modules/safe/api/api.types.ts';

/**
 * Validates the safeTxHash and the chain id typed for `ykwallet safe fetch`.
 *
 * @param {string} hash - The safeTxHash, as typed.
 * @param {string} chainIdText - The value of `--chain-id`, as typed.
 * @param {z.RefinementCtx} context - The arguments schema's context, which collects an issue per invalid value.
 *
 * @returns {TransactionRequest | undefined} The request, or `undefined` once an issue is added.
 */
export function transactionRequest(
  hash: string,
  chainIdText: string,
  context: z.RefinementCtx,
): TransactionRequest | undefined {
  const safeTxHash = fieldValue(hash32Schema, hash, 'safeTxHash', context);
  const chainId = fieldValue(chainIdSchema, chainIdText, '--chain-id', context);
  return safeTxHash === undefined || chainId === undefined ? undefined : { safeTxHash, chainId };
}

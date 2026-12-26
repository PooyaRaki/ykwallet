// The transaction JSON `ykwallet safe sign` takes, built from what a Safe service sent and checked against the hash asked for.
import { zeroAddress } from 'viem';
import { parseWith } from '#src/shared/validation/validation.ts';
import { computeSafeTxHash } from '#src/modules/safe/tx/tx-hash.ts';
import { SAFE_API_MESSAGES } from '#src/modules/safe/api/api.messages.ts';
import { safeTransactionSchema } from '#src/modules/safe/tx/tx.schemas.ts';
import type { TransactionJson, ServiceTransaction, TransactionRequest } from '#src/modules/safe/api/api.types.ts';

/**
 * Turns a service's transaction into the transaction JSON, filling in what the service leaves `null`.
 *
 * @param {ServiceTransaction} transaction - The transaction the service sent.
 * @param {TransactionRequest} args - The hash asked for, which the JSON carries instead of the service's, and the chain.
 * @param {string} safeVersion - The Safe's version, without the `+L2` suffix.
 *
 * @returns {TransactionJson} The transaction JSON, still to be checked by {@link assertValidTransaction}.
 */
export function toTransactionJson(
  transaction: ServiceTransaction,
  args: TransactionRequest,
  safeVersion: string,
): TransactionJson {
  return {
    safeAddress: transaction.safe,
    chainId: args.chainId,
    safeVersion,
    to: transaction.to,
    value: transaction.value,
    data: transaction.data ?? '0x',
    operation: transaction.operation,
    safeTxGas: transaction.safeTxGas,
    baseGas: transaction.baseGas,
    gasPrice: transaction.gasPrice,
    gasToken: transaction.gasToken ?? zeroAddress,
    refundReceiver: transaction.refundReceiver ?? zeroAddress,
    nonce: transaction.nonce,
    safeTxHash: args.safeTxHash,
  };
}

/**
 * Checks the transaction JSON as `ykwallet safe sign` will: every field against the Safe transaction schema, and the hash
 * computed from the fields against the hash that was asked for. No service is trusted, so a transaction one changed
 * is refused here, before it is shown or printed.
 *
 * @param {TransactionJson} json - The transaction JSON, carrying the hash that was asked for.
 * @param {string} context - Which service sent the transaction, for errors about its fields.
 *
 * @throws {Error} If a field is invalid, or the fields do not hash to the hash that was asked for.
 */
export function assertValidTransaction(json: TransactionJson, context: string): void {
  const computed = computeSafeTxHash(parseWith(safeTransactionSchema, json, context));
  if (computed !== json.safeTxHash) {
    throw new Error(SAFE_API_MESSAGES.hashMismatch(json.safeTxHash, computed));
  }
}

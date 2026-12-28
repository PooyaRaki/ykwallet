// The transaction JSON `ykwallet safe sign` takes, built from what a Safe service sent once it hashes to the hash asked for.
import { zeroAddress } from 'viem';
import { parseWith } from '#src/shared/validation/validation.ts';
import { computeSafeTxHash } from '#src/modules/safe/tx/tx-hash.ts';
import { SAFE_API_MESSAGES } from '#src/modules/safe/api/api.messages.ts';
import { hashedTransactionSchema } from '#src/modules/safe/tx/tx.schemas.ts';
import type {
  TransactionJson,
  ServiceTransaction,
  TransactionRequest,
  UnversionedTransactionJson,
} from '#src/modules/safe/api/api.types.ts';

/**
 * Turns a service's transaction into the transaction JSON, but for the Safe's version, and checks it: every field as
 * `ykwallet safe sign` will, and the hash computed from the fields against the hash that was asked for. No service is
 * trusted, so a transaction one changed, its chain included, is refused here, before anything else is done with it.
 *
 * @param {ServiceTransaction} transaction - The transaction the service sent.
 * @param {TransactionRequest} args - The hash asked for, which the JSON carries instead of the service's, and the chain.
 * @param {string} service - The name of the service, for errors.
 *
 * @returns {UnversionedTransactionJson} The checked fields, with what the service leaves `null` filled in.
 * @throws {Error} If a field is invalid, or the fields do not hash to the hash that was asked for.
 */
export function checkedTransactionJson(
  transaction: ServiceTransaction,
  args: TransactionRequest,
  service: string,
): UnversionedTransactionJson {
  const json = {
    safeAddress: transaction.safe,
    chainId: args.chainId,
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
  const computed = computeSafeTxHash(
    parseWith(hashedTransactionSchema, json, SAFE_API_MESSAGES.transactionContext(service)),
  );
  if (computed !== args.safeTxHash) {
    throw new Error(SAFE_API_MESSAGES.hashMismatch(service, args.safeTxHash, computed));
  }
  return json;
}

/**
 * Completes the transaction JSON with the Safe's version, in the field order of the JSON.
 *
 * @param {UnversionedTransactionJson} json - The checked fields.
 * @param {string} safeVersion - The Safe's version, without the `+L2` suffix.
 *
 * @returns {TransactionJson} The transaction JSON.
 */
export function withSafeVersion(json: UnversionedTransactionJson, safeVersion: string): TransactionJson {
  const { safeAddress, chainId, ...fields } = json;
  return { safeAddress, chainId, safeVersion, ...fields };
}

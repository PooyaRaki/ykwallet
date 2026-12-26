// The Safe Transaction Service: a pending transaction, fetched and checked, as the transaction JSON `ykwallet safe sign` takes.
import { type Hex, zeroAddress } from 'viem';
import type { HttpFetch } from '#src/shared/http/http.types.ts';
import { parseWith } from '#src/shared/validation/validation.ts';
import { computeSafeTxHash } from '#src/modules/safe/tx/tx-hash.ts';
import { SAFE_API_MESSAGES } from '#src/modules/safe/api/api.messages.ts';
import { safeTransactionSchema } from '#src/modules/safe/tx/tx.schemas.ts';
import { requestJson, requestJsonIfFound } from '#src/modules/safe/api/service-request.ts';
import { SAFE_PATH, TX_SERVICE_TRANSACTION_PATH } from '#src/modules/safe/api/api.constants.ts';
import {
  safeVersionSchema,
  heldSignaturesSchema,
  serviceTransactionSchema,
} from '#src/modules/safe/api/api.schemas.ts';
import type {
  ServiceAccount,
  TransactionJson,
  ServiceTransaction,
  TransactionRequest,
} from '#src/modules/safe/api/api.types.ts';

/**
 * Where the service has a transaction.
 *
 * @param {ServiceAccount} service - The chain's Transaction Service.
 * @param {Hex} safeTxHash - The transaction.
 *
 * @returns {string} The URL.
 */
function transactionUrl(service: ServiceAccount, safeTxHash: Hex): string {
  return `${service.baseUrl}${TX_SERVICE_TRANSACTION_PATH}${safeTxHash}/`;
}

/**
 * Turns the service's transaction into the transaction JSON, filling in what the service leaves `null`.
 *
 * @param {ServiceTransaction} transaction - The transaction the service sent.
 * @param {TransactionRequest} args - The hash and the chain asked for: the JSON carries these, not the service's.
 * @param {string} safeVersion - The Safe's version, without the `+L2` suffix.
 *
 * @returns {TransactionJson} The transaction JSON.
 */
function toTransactionJson(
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
 * computed from the fields against the hash that was asked for. The service is not trusted, so a transaction it changed
 * is refused here, before it is printed.
 *
 * @param {TransactionJson} json - The transaction JSON, carrying the hash that was asked for.
 *
 * @throws {Error} If a field is invalid, or the fields do not hash to the hash that was asked for.
 */
function assertValidTransaction(json: TransactionJson): void {
  const transaction = parseWith(safeTransactionSchema, json, SAFE_API_MESSAGES.transactionContext);
  const computed = computeSafeTxHash(transaction);
  if (computed !== json.safeTxHash) {
    throw new Error(SAFE_API_MESSAGES.hashMismatch(json.safeTxHash, computed));
  }
}

/**
 * Fetches a transaction from the chain's Transaction Service and refuses one already executed.
 *
 * @param {ServiceAccount} service - The chain's Transaction Service and the API key.
 * @param {HttpFetch} http - Sends the request.
 * @param {TransactionRequest} args - The safeTxHash and the chain.
 *
 * @returns {Promise<ServiceTransaction>} The pending transaction, as the service describes it.
 * @throws {Error} If the answer is invalid or the transaction is already executed.
 */
async function fetchPendingTransaction(
  service: ServiceAccount,
  http: HttpFetch,
  args: TransactionRequest,
): Promise<ServiceTransaction> {
  const url = transactionUrl(service, args.safeTxHash);
  const answer = await requestJson(http, { url, apiKey: service.apiKey });
  const transaction = parseWith(serviceTransactionSchema, answer, SAFE_API_MESSAGES.transactionContext);
  if (transaction.isExecuted) {
    throw new Error(SAFE_API_MESSAGES.executed(args.safeTxHash));
  }
  return transaction;
}

/**
 * Fetches a pending transaction and its Safe's version from the chain's Transaction Service, and checks them. The
 * service is not trusted: the transaction is validated as `ykwallet safe sign` validates it, and refused unless its fields
 * hash to the hash that was asked for.
 *
 * @param {ServiceAccount} service - The chain's Transaction Service and the API key.
 * @param {HttpFetch} http - Sends the requests.
 * @param {TransactionRequest} args - The safeTxHash and the chain.
 *
 * @returns {Promise<TransactionJson>} The transaction JSON for `ykwallet safe sign`.
 * @throws {Error} If a service answer is invalid, the transaction is already executed, or its fields do not hash to the hash that was asked for.
 */
export async function fetchTransaction(
  service: ServiceAccount,
  http: HttpFetch,
  args: TransactionRequest,
): Promise<TransactionJson> {
  const transaction = await fetchPendingTransaction(service, http, args);
  const safeUrl = `${service.baseUrl}${SAFE_PATH}${transaction.safe}/`;
  const safe = await requestJson(http, { url: safeUrl, apiKey: service.apiKey });
  const json = toTransactionJson(transaction, args, parseWith(safeVersionSchema, safe, SAFE_API_MESSAGES.safeContext));
  assertValidTransaction(json);
  return json;
}

/**
 * Fetches the signatures the chain's Transaction Service holds for a transaction. The service is not trusted: check
 * whose each one is before using it.
 *
 * @param {ServiceAccount} service - The chain's Transaction Service and the API key.
 * @param {HttpFetch} http - Sends the request.
 * @param {Hex} safeTxHash - The transaction, lower-case.
 *
 * @returns {Promise<readonly Hex[]>} The 65-byte signatures; none when the service does not know the transaction.
 * @throws {Error} If the service cannot be reached or its answer is invalid.
 */
export async function fetchSignatures(
  service: ServiceAccount,
  http: HttpFetch,
  safeTxHash: Hex,
): Promise<readonly Hex[]> {
  const url = transactionUrl(service, safeTxHash);
  const answer = await requestJsonIfFound(http, { url, apiKey: service.apiKey });
  return answer === undefined ? [] : parseWith(heldSignaturesSchema, answer, SAFE_API_MESSAGES.transactionContext);
}

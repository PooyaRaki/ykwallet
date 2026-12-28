// The Safe Transaction Service: a pending transaction, fetched and checked, as the transaction JSON `ykwallet safe sign` takes.
import type { Address } from 'viem';
import type { HttpFetch } from '#src/shared/http/http.types.ts';
import { parseWith } from '#src/shared/validation/validation.ts';
import { requestJson } from '#src/modules/safe/api/service-request.ts';
import { SAFE_API_MESSAGES } from '#src/modules/safe/api/api.messages.ts';
import { SAFE_PATH, TX_SERVICE_TRANSACTION_PATH } from '#src/modules/safe/api/api.constants.ts';
import { safeVersionSchema, serviceTransactionSchema } from '#src/modules/safe/api/api.schemas.ts';
import { withSafeVersion, checkedTransactionJson } from '#src/modules/safe/api/transaction-json.ts';
import type {
  ServiceAccount,
  TransactionJson,
  ServiceTransaction,
  TransactionRequest,
} from '#src/modules/safe/api/api.types.ts';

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
  const transactionUrl = `${service.baseUrl}${TX_SERVICE_TRANSACTION_PATH}${args.safeTxHash}/`;
  const answer = await requestJson(http, { url: transactionUrl, apiKey: service.apiKey });
  const transaction = parseWith(
    serviceTransactionSchema,
    answer,
    SAFE_API_MESSAGES.transactionContext(SAFE_API_MESSAGES.txServiceName),
  );
  if (transaction.isExecuted) {
    throw new Error(SAFE_API_MESSAGES.executed(args.safeTxHash));
  }
  return transaction;
}

/**
 * Fetches the version of a Safe from the chain's Transaction Service.
 *
 * @param {ServiceAccount} service - The chain's Transaction Service and the API key.
 * @param {HttpFetch} http - Sends the request.
 * @param {Address} safe - The Safe, checksummed.
 *
 * @returns {Promise<string>} The version, without the `+L2` suffix.
 * @throws {Error} If the service does not know the Safe, its answer is invalid, or the Safe is too old for this tool.
 */
export async function fetchSafeVersion(service: ServiceAccount, http: HttpFetch, safe: Address): Promise<string> {
  const url = `${service.baseUrl}${SAFE_PATH}${safe}/`;
  const answer = await requestJson(http, { url, apiKey: service.apiKey });
  return parseWith(safeVersionSchema, answer, SAFE_API_MESSAGES.safeContext);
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
  const json = checkedTransactionJson(transaction, args, SAFE_API_MESSAGES.txServiceName);
  return withSafeVersion(json, await fetchSafeVersion(service, http, json.safeAddress));
}

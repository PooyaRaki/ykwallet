// The Safe Queue Service, which serves every chain: a pending transaction, and a signature added to one.
import type { Hex, Address } from 'viem';
import type { HttpFetch } from '#src/shared/http/http.types.ts';
import { parseWith } from '#src/shared/validation/validation.ts';
import { requestJson } from '#src/modules/safe/api/service-request.ts';
import { SAFE_API_MESSAGES } from '#src/modules/safe/api/api.messages.ts';
import { SIGNATURES_SUFFIX, QUEUE_TRANSACTION_PATH } from '#src/modules/safe/api/api.constants.ts';
import { confirmationsSchema, serviceTransactionSchema } from '#src/modules/safe/api/api.schemas.ts';
import type { ServiceAccount, SignatureRequest, ServiceTransaction } from '#src/modules/safe/api/api.types.ts';

/**
 * Fetches a transaction from the Queue Service, which finds it by its hash alone and says which chain it is on, and
 * refuses one already executed.
 *
 * @param {ServiceAccount} service - The Queue Service and the API key.
 * @param {HttpFetch} http - Sends the request.
 * @param {Hex} safeTxHash - The transaction's hash, lower-case.
 *
 * @returns {Promise<ServiceTransaction>} The transaction and its chain, as the service describes them: not checked
 * against the hash yet.
 * @throws {Error} If the service does not know the transaction, its answer is invalid, or it is already executed.
 */
export async function fetchQueuedTransaction(
  service: ServiceAccount,
  http: HttpFetch,
  safeTxHash: Hex,
): Promise<ServiceTransaction> {
  const url = `${service.baseUrl}${QUEUE_TRANSACTION_PATH}${safeTxHash}`;
  const notFoundHint = SAFE_API_MESSAGES.notQueuedHint;
  const answer = await requestJson(http, { url, apiKey: service.apiKey, notFoundHint });
  const transaction = parseWith(serviceTransactionSchema, answer, SAFE_API_MESSAGES.transactionContext);
  if (transaction.isExecuted) {
    throw new Error(SAFE_API_MESSAGES.executed(safeTxHash));
  }
  return transaction;
}

/**
 * Adds a signature to a pending transaction on the Queue Service, which checks it is from an owner of the Safe and
 * finds the chain from the transaction.
 *
 * @param {ServiceAccount} service - The Queue Service and the API key.
 * @param {HttpFetch} http - Sends the request.
 * @param {SignatureRequest} args - The safeTxHash and the signature.
 *
 * @returns {Promise<readonly Address[]>} The owners whose confirmations the service added.
 * @throws {Error} If the service refuses the signature.
 */
export async function postSignature(
  service: ServiceAccount,
  http: HttpFetch,
  args: SignatureRequest,
): Promise<readonly Address[]> {
  const url = `${service.baseUrl}${QUEUE_TRANSACTION_PATH}${args.safeTxHash}${SIGNATURES_SUFFIX}`;
  const body = { signatures: [args.signature] };
  const answer = await requestJson(http, { url, apiKey: service.apiKey, body });
  return parseWith(confirmationsSchema, answer, SAFE_API_MESSAGES.confirmationsContext);
}

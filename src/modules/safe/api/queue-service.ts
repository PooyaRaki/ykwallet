// The Safe Queue Service, which serves every chain: a pending transaction, and its signatures, read and added.
import type { Hex, Address } from 'viem';
import type { HttpFetch } from '#src/shared/http/http.types.ts';
import { parseWith } from '#src/shared/validation/validation.ts';
import { SAFE_API_MESSAGES } from '#src/modules/safe/api/api.messages.ts';
import { requestJson, requestJsonIfFound } from '#src/modules/safe/api/service-request.ts';
import type { ServiceAccount, SignatureRequest, ServiceTransaction } from '#src/modules/safe/api/api.types.ts';
import {
  confirmationsSchema,
  heldSignaturesSchema,
  serviceTransactionSchema,
} from '#src/modules/safe/api/api.schemas.ts';
import {
  SIGNATURES_SUFFIX,
  QUEUE_TRANSACTION_PATH,
  UNKNOWN_TRANSACTION_DETAIL,
} from '#src/modules/safe/api/api.constants.ts';

/**
 * Asks the Queue Service for a transaction, which it finds on any chain by its hash.
 *
 * @param {ServiceAccount} service - The Queue Service and the API key.
 * @param {HttpFetch} http - Sends the request.
 * @param {Hex} safeTxHash - The transaction, lower-case.
 *
 * @returns {Promise<unknown>} The answer, not yet validated; `undefined` when the service does not know the transaction.
 * @throws {Error} If the service cannot be reached or answers with an error.
 */
async function requestTransaction(service: ServiceAccount, http: HttpFetch, safeTxHash: Hex): Promise<unknown> {
  const url = `${service.baseUrl}${QUEUE_TRANSACTION_PATH}${safeTxHash}`;
  return await requestJsonIfFound(http, { url, apiKey: service.apiKey }, UNKNOWN_TRANSACTION_DETAIL);
}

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
  const answer = await requestTransaction(service, http, safeTxHash);
  if (answer === undefined) {
    throw new Error(SAFE_API_MESSAGES.notQueued(safeTxHash));
  }
  const transaction = parseWith(serviceTransactionSchema, answer, SAFE_API_MESSAGES.transactionContext);
  if (transaction.isExecuted) {
    throw new Error(SAFE_API_MESSAGES.executed(safeTxHash));
  }
  return transaction;
}

/**
 * Reads the signatures in the Queue Service's answer for a transaction. The service is not trusted: check whose each one
 * is before using it.
 *
 * @param {unknown} answer - The answer, or its `confirmations` alone, as {@link fetchQueuedTransaction} passes them on.
 *
 * @returns {readonly Hex[]} The 65-byte signatures.
 * @throws {Error} If the confirmations are invalid.
 */
export function readSignatures(answer: unknown): readonly Hex[] {
  return parseWith(heldSignaturesSchema, answer, SAFE_API_MESSAGES.confirmationsContext);
}

/**
 * Fetches the signatures the Queue Service holds for a transaction, which it finds on any chain by its hash. The
 * service is not trusted: check whose each one is before using it.
 *
 * @param {ServiceAccount} service - The Queue Service and the API key.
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
  const answer = await requestTransaction(service, http, safeTxHash);
  return answer === undefined ? [] : readSignatures(answer);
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

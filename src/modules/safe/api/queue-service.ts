// The Safe Queue Service: the signatures of a pending transaction, read and added.
import type { Hex, Address } from 'viem';
import type { HttpFetch } from '#src/shared/http/http.types.ts';
import { parseWith } from '#src/shared/validation/validation.ts';
import { SAFE_API_MESSAGES } from '#src/modules/safe/api/api.messages.ts';
import type { ServiceAccount, SignatureRequest } from '#src/modules/safe/api/api.types.ts';
import { requestJson, requestJsonIfFound } from '#src/modules/safe/api/service-request.ts';
import { confirmationsSchema, heldSignaturesSchema } from '#src/modules/safe/api/api.schemas.ts';
import {
  SIGNATURES_SUFFIX,
  QUEUE_TRANSACTION_PATH,
  UNKNOWN_TRANSACTION_DETAIL,
} from '#src/modules/safe/api/api.constants.ts';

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
  const url = `${service.baseUrl}${QUEUE_TRANSACTION_PATH}${safeTxHash}`;
  const answer = await requestJsonIfFound(http, { url, apiKey: service.apiKey }, UNKNOWN_TRANSACTION_DETAIL);
  return answer === undefined ? [] : parseWith(heldSignaturesSchema, answer, SAFE_API_MESSAGES.confirmationsContext);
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

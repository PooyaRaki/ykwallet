// The Safe Queue Service: a signature added to a pending transaction.
import type { Address } from 'viem';
import type { HttpFetch } from '#src/shared/http/http.types.ts';
import { parseWith } from '#src/shared/validation/validation.ts';
import type { AppConfig } from '#src/core/config/config.types.ts';
import { requestJson } from '#src/modules/safe/api/service-request.ts';
import { SAFE_API_MESSAGES } from '#src/modules/safe/api/api.messages.ts';
import type { SignatureRequest } from '#src/modules/safe/api/api.types.ts';
import { confirmationsSchema } from '#src/modules/safe/api/api.schemas.ts';
import { SIGNATURES_SUFFIX, QUEUE_TRANSACTION_PATH } from '#src/modules/safe/api/api.constants.ts';

/**
 * Adds a signature to a pending transaction on the Queue Service, which checks it is from an owner of the Safe and
 * finds the chain from the transaction.
 *
 * @param {AppConfig} config - The configuration: the Queue Service and the API key.
 * @param {HttpFetch} http - Sends the request.
 * @param {SignatureRequest} args - The safeTxHash and the signature.
 *
 * @returns {Promise<readonly Address[]>} The owners whose confirmations the service added.
 * @throws {Error} If no Queue Service is configured, or the service refuses the signature.
 */
export async function postSignature(
  config: AppConfig,
  http: HttpFetch,
  args: SignatureRequest,
): Promise<readonly Address[]> {
  if (config.queueService === undefined) {
    throw new Error(SAFE_API_MESSAGES.noQueueService);
  }
  const url = `${config.queueService}${QUEUE_TRANSACTION_PATH}${args.safeTxHash}${SIGNATURES_SUFFIX}`;
  const body = { signatures: [args.signature] };
  const answer = await requestJson(http, { url, apiKey: config.apiKey, body });
  return parseWith(confirmationsSchema, answer, SAFE_API_MESSAGES.confirmationsContext);
}

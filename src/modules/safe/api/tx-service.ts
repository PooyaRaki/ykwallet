// The Safe Transaction Service of a chain, asked only for what the Queue Service does not send: the version of a Safe.
import type { Address } from 'viem';
import type { HttpFetch } from '#src/shared/http/http.types.ts';
import { parseWith } from '#src/shared/validation/validation.ts';
import { SAFE_PATH } from '#src/modules/safe/api/api.constants.ts';
import { requestJson } from '#src/modules/safe/api/service-request.ts';
import type { ServiceAccount } from '#src/modules/safe/api/api.types.ts';
import { safeVersionSchema } from '#src/modules/safe/api/api.schemas.ts';
import { SAFE_API_MESSAGES } from '#src/modules/safe/api/api.messages.ts';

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

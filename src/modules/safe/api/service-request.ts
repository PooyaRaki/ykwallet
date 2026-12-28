import { sendHttpRequest } from '#src/shared/http/http-request.ts';
import type { ServiceRequest } from '#src/modules/safe/api/api.types.ts';
import { errorDetailSchema } from '#src/modules/safe/api/api.schemas.ts';
import { SAFE_API_MESSAGES } from '#src/modules/safe/api/api.messages.ts';
import type { HttpFetch, HttpTextRequest, HttpTextResponse } from '#src/shared/http/http.types.ts';
import {
  HEADER,
  BEARER_PREFIX,
  JSON_MEDIA_TYPE,
  NOT_FOUND_STATUS,
  AUTH_FAILURE_STATUSES,
  MAX_ERROR_DETAIL_LENGTH,
} from '#src/modules/safe/api/api.constants.ts';

/**
 * Builds the request: JSON in and out, and the API key as a bearer token when there is one.
 *
 * @param {ServiceRequest} request - The URL, the API key and the body, if any.
 *
 * @returns {HttpTextRequest} A POST with the body as JSON, or a GET without a body.
 */
function textRequest(request: ServiceRequest): HttpTextRequest {
  const headers = {
    [HEADER.ACCEPT]: JSON_MEDIA_TYPE,
    ...(request.apiKey === undefined ? {} : { [HEADER.AUTHORIZATION]: `${BEARER_PREFIX}${request.apiKey}` }),
    ...(request.body === undefined ? {} : { [HEADER.CONTENT_TYPE]: JSON_MEDIA_TYPE }),
  };
  return request.body === undefined
    ? { url: request.url, method: 'GET', headers }
    : { url: request.url, method: 'POST', headers, body: JSON.stringify(request.body) };
}

/**
 * Finds the service's own message in an error answer, cut to a readable length.
 *
 * @param {string} text - The body of the error answer.
 *
 * @returns {string} The message, or an empty string when the body holds none.
 */
function errorDetail(text: string): string {
  try {
    const result = errorDetailSchema.safeParse(JSON.parse(text));
    return result.success ? result.data.slice(0, MAX_ERROR_DETAIL_LENGTH) : '';
  } catch {
    return '';
  }
}

/**
 * Reads a service's answer as JSON.
 *
 * @param {ServiceRequest} request - What was asked; its URL is named in errors.
 * @param {HttpTextResponse} response - The answer.
 *
 * @returns {unknown} The parsed answer, not yet validated.
 * @throws {Error} If the answer has an error status or is not JSON.
 */
function answerJson(request: ServiceRequest, { ok, status, text }: HttpTextResponse): unknown {
  if (!ok) {
    const hint = AUTH_FAILURE_STATUSES.has(status) ? SAFE_API_MESSAGES.apiKeyHint : '';
    throw new Error(`${SAFE_API_MESSAGES.refused(request.url, status, errorDetail(text))}${hint}`);
  }
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(SAFE_API_MESSAGES.responseNotJson(request.url), { cause: error });
  }
}

/**
 * Calls a Safe service and returns its JSON answer. The answer is untrusted: validate it before use. Error messages
 * name the URL and the service's own message, never the API key.
 *
 * @param {HttpFetch} http - Sends the request.
 * @param {ServiceRequest} request - The URL, the API key and the body, if any.
 *
 * @returns {Promise<unknown>} The parsed answer, not yet validated.
 * @throws {Error} If the service cannot be reached, answers with an error status, or sends too much or no JSON.
 */
export async function requestJson(http: HttpFetch, request: ServiceRequest): Promise<unknown> {
  return answerJson(request, await sendHttpRequest(http, textRequest(request)));
}

/**
 * As {@link requestJson}, for something the service may not know. Only a 404 with the service's own message for that
 * counts: any other one is a failure, such as a wrong URL.
 *
 * @param {HttpFetch} http - Sends the request.
 * @param {ServiceRequest} request - The URL, the API key and the body, if any.
 * @param {string} unknownDetail - The service's message for something it does not know.
 *
 * @returns {Promise<unknown>} The parsed answer, not yet validated; `undefined` when the service does not know it.
 * @throws {Error} If the service cannot be reached, answers with another error, or sends too much or no JSON.
 */
export async function requestJsonIfFound(
  http: HttpFetch,
  request: ServiceRequest,
  unknownDetail: string,
): Promise<unknown> {
  const response = await sendHttpRequest(http, textRequest(request));
  const isUnknown = response.status === NOT_FOUND_STATUS && errorDetail(response.text) === unknownDetail;
  return isUnknown ? undefined : answerJson(request, response);
}

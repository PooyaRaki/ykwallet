import { errorMessage } from '#src/shared/text/error-message.ts';
import type { ServiceRequest } from '#src/modules/safe/api/api.types.ts';
import { errorDetailSchema } from '#src/modules/safe/api/api.schemas.ts';
import { SAFE_API_MESSAGES } from '#src/modules/safe/api/api.messages.ts';
import type { HttpFetch, HttpResponse, HttpRequestInit } from '#src/shared/http/http.types.ts';
import {
  HEADER,
  BEARER_PREFIX,
  JSON_MEDIA_TYPE,
  MAX_RESPONSE_BYTES,
  REQUEST_TIMEOUT_MS,
  AUTH_FAILURE_STATUSES,
  MAX_ERROR_DETAIL_LENGTH,
} from '#src/modules/safe/api/api.constants.ts';

/**
 * Builds the request: JSON in and out, the API key as a bearer token when there is one, no redirects, and a timeout.
 *
 * @param {ServiceRequest} request - The URL, the API key and the body, if any.
 *
 * @returns {HttpRequestInit} A POST with the body as JSON, or a GET without a body.
 */
function requestInit(request: ServiceRequest): HttpRequestInit {
  const headers = {
    [HEADER.ACCEPT]: JSON_MEDIA_TYPE,
    ...(request.apiKey === undefined ? {} : { [HEADER.AUTHORIZATION]: `${BEARER_PREFIX}${request.apiKey}` }),
    ...(request.body === undefined ? {} : { [HEADER.CONTENT_TYPE]: JSON_MEDIA_TYPE }),
  };
  const common = { headers, redirect: 'error', signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) } as const;
  return request.body === undefined
    ? { ...common, method: 'GET' }
    : { ...common, method: 'POST', body: JSON.stringify(request.body) };
}

/**
 * Says why a request failed: `fetch` rejects with a generic `fetch failed` and keeps the reason in its `cause`.
 *
 * @param {unknown} error - What the request rejected with.
 *
 * @returns {string} The cause's message when there is one, else the error's own.
 */
function failureReason(error: unknown): string {
  return error instanceof Error && error.cause instanceof Error ? error.cause.message : errorMessage(error);
}

/**
 * Sends the request.
 *
 * @param {HttpFetch} http - Sends the request.
 * @param {ServiceRequest} request - The URL, the API key and the body, if any.
 *
 * @returns {Promise<HttpResponse>} The response, its body not read yet.
 * @throws {Error} If the service cannot be reached, a redirect comes back, or the time runs out.
 */
async function send(http: HttpFetch, request: ServiceRequest): Promise<HttpResponse> {
  try {
    return await http(request.url, requestInit(request));
  } catch (error) {
    throw new Error(SAFE_API_MESSAGES.unreachable(request.url, failureReason(error)), { cause: error });
  }
}

/**
 * Collects the chunks of a body until it ends or grows past the limit.
 *
 * @param {AsyncIterable<Uint8Array> | Iterable<Uint8Array>} body - The body as it arrives.
 * @param {Uint8Array[]} chunks - Receives the chunks read within the limit.
 *
 * @returns {Promise<number>} The bytes read, the chunk that crossed the limit included.
 * @throws {Error} Whatever reading the body throws (a failure or a timeout).
 */
async function collectChunks(
  body: AsyncIterable<Uint8Array> | Iterable<Uint8Array>,
  chunks: Uint8Array[],
): Promise<number> {
  let size = 0;
  for await (const chunk of body) {
    size += chunk.byteLength;
    if (size > MAX_RESPONSE_BYTES) {
      return size;
    }
    chunks.push(chunk);
  }
  return size;
}

/**
 * Reads the answer's body, stopping as soon as it grows past the limit, so a service cannot fill the memory.
 *
 * @param {HttpResponse} response - The response.
 * @param {string} url - Where it came from, named in errors.
 *
 * @returns {Promise<string>} The body, decoded as UTF-8.
 * @throws {Error} If the body is larger than 2 MiB, or fails or times out while arriving.
 */
async function readBody(response: HttpResponse, url: string): Promise<string> {
  const chunks: Uint8Array[] = [];
  let size: number;
  try {
    size = await collectChunks(response.body ?? [], chunks);
  } catch (error) {
    throw new Error(SAFE_API_MESSAGES.unreachable(url, failureReason(error)), { cause: error });
  }
  if (size > MAX_RESPONSE_BYTES) {
    throw new Error(SAFE_API_MESSAGES.responseTooLarge(url));
  }
  return Buffer.concat(chunks).toString('utf8');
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
  const response = await send(http, request);
  const text = await readBody(response, request.url);
  if (!response.ok) {
    const hint = AUTH_FAILURE_STATUSES.has(response.status) ? SAFE_API_MESSAGES.apiKeyHint : '';
    throw new Error(`${SAFE_API_MESSAGES.refused(request.url, response.status, errorDetail(text))}${hint}`);
  }
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(SAFE_API_MESSAGES.responseNotJson(request.url), { cause: error });
  }
}

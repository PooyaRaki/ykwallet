// One HTTP request with the limits every service call shares: no redirect, a timeout, and a bounded answer.
import { errorMessage } from '#src/shared/text/error-message.ts';
import { HTTP_MESSAGES } from '#src/shared/http/http.messages.ts';
import { MAX_RESPONSE_BYTES, REQUEST_TIMEOUT_MS } from '#src/shared/http/http.constants.ts';
import type {
  HttpFetch,
  HttpResponse,
  HttpRequestInit,
  HttpTextRequest,
  HttpTextResponse,
} from '#src/shared/http/http.types.ts';

/**
 * Builds the `fetch` options: the method, the headers and the body, no redirects, and a timeout.
 *
 * @param {HttpTextRequest} request - The method, the headers and the body, if any.
 *
 * @returns {HttpRequestInit} The options.
 */
function requestInit(request: HttpTextRequest): HttpRequestInit {
  const common = {
    method: request.method,
    headers: request.headers,
    redirect: 'error',
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  } as const;
  return request.body === undefined ? common : { ...common, body: request.body };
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
 * @param {HttpTextRequest} request - The request.
 *
 * @returns {Promise<HttpResponse>} The response, its body not read yet.
 * @throws {Error} If the server cannot be reached, a redirect comes back, or the time runs out.
 */
async function send(http: HttpFetch, request: HttpTextRequest): Promise<HttpResponse> {
  try {
    return await http(request.url, requestInit(request));
  } catch (error) {
    throw new Error(HTTP_MESSAGES.unreachable(request.url, failureReason(error)), { cause: error });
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
 * Reads the answer's body, stopping as soon as it grows past the limit, so a server cannot fill the memory.
 *
 * @param {HttpResponse} response - The response.
 * @param {HttpTextRequest} request - What it answers: the URL named in errors, and the error for a large answer.
 *
 * @returns {Promise<string>} The body, decoded as UTF-8.
 * @throws {Error} If the body is larger than 2 MiB, or fails or times out while arriving.
 */
async function readBody(response: HttpResponse, request: HttpTextRequest): Promise<string> {
  const chunks: Uint8Array[] = [];
  let size: number;
  try {
    size = await collectChunks(response.body ?? [], chunks);
  } catch (error) {
    throw new Error(HTTP_MESSAGES.unreachable(request.url, failureReason(error)), { cause: error });
  }
  if (size > MAX_RESPONSE_BYTES) {
    throw new Error(request.tooLargeMessage ?? HTTP_MESSAGES.responseTooLarge(request.url));
  }
  return Buffer.concat(chunks).toString('utf8');
}

/**
 * Sends one HTTP request without following redirects, within a timeout, and reads at most 2 MiB of the answer. An
 * error status is returned, not thrown: the caller decides what it means. The answer is untrusted.
 *
 * @param {HttpFetch} http - Sends the request.
 * @param {HttpTextRequest} request - The URL, the method, the headers and the body, if any.
 *
 * @returns {Promise<HttpTextResponse>} The status and the body as text.
 * @throws {Error} If the server cannot be reached, a redirect comes back, the time runs out, or the answer is larger
 * than 2 MiB.
 */
export async function sendHttpRequest(http: HttpFetch, request: HttpTextRequest): Promise<HttpTextResponse> {
  const response = await send(http, request);
  const text = await readBody(response, request);
  return { status: response.status, ok: response.ok, text };
}

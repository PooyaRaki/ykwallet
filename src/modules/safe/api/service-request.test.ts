import { faker } from '@faker-js/faker';
import { FakeHttp } from '#src/testing/fake-http.ts';
import { expect, describe, test as it } from 'vitest';
import type { HttpFetch } from '#src/shared/http/http.types.ts';
import { fakeApiKey, fakeServiceUrl } from '#src/testing/faker.ts';
import { requestJson } from '#src/modules/safe/api/service-request.ts';
import type { FakeHttpAnswer } from '#src/testing/fake-services.types.ts';
import { SAFE_API_MESSAGES } from '#src/modules/safe/api/api.messages.ts';

/**
 * A network that answers one request.
 *
 * @param {FakeHttpAnswer} answer - The answer.
 *
 * @returns {{ http: FakeHttp; send: HttpFetch }} The fake, and its fetch function.
 */
function answering(answer: FakeHttpAnswer): { http: FakeHttp; send: HttpFetch } {
  const http = new FakeHttp([answer]);
  return { http, send: http.fetch };
}

/**
 * A random JSON object.
 *
 * @returns {Record<string, string>} A few random keys and values.
 */
function fakeJsonObject(): Record<string, string> {
  return Object.fromEntries(faker.helpers.multiple(() => [faker.string.alpha(8), faker.lorem.word()], { count: 3 }));
}

describe('requestJson', () => {
  it('sends a GET for JSON with the API key as a bearer token, refusing redirects, and parses the answer', async () => {
    const url = fakeServiceUrl();
    const apiKey = fakeApiKey();
    const value = fakeJsonObject();
    const { http, send } = answering({ status: 200, body: JSON.stringify(value) });
    expect(await requestJson(send, { url, apiKey })).toStrictEqual(value);
    expect(http.requests).toStrictEqual([
      {
        url,
        init: {
          method: 'GET',
          headers: { accept: 'application/json', authorization: `Bearer ${apiKey}` },
          redirect: 'error',
          signal: expect.any(AbortSignal),
        },
      },
    ]);
  });

  it('sends no authorization header without an API key', async () => {
    const { http, send } = answering({ status: 200, body: '{}' });
    await requestJson(send, { url: fakeServiceUrl(), apiKey: undefined });
    expect(http.requests[0]?.init.headers).toStrictEqual({ accept: 'application/json' });
  });

  it('sends a body as a JSON POST', async () => {
    const body = fakeJsonObject();
    const { http, send } = answering({ status: 201, body: '[]' });
    expect(await requestJson(send, { url: fakeServiceUrl(), apiKey: undefined, body })).toStrictEqual([]);
    const [request] = http.requests;
    expect(request?.init.method).toBe('POST');
    expect(request?.init.body).toBe(JSON.stringify(body));
    expect(request?.init.headers).toStrictEqual({ accept: 'application/json', 'content-type': 'application/json' });
  });
});

describe('requestJson failures', () => {
  it('names the reason fetch keeps in its cause when the service cannot be reached', async () => {
    const url = fakeServiceUrl();
    const reason = faker.lorem.sentence();
    const { send } = answering({ error: new TypeError('fetch failed', { cause: new Error(reason) }) });
    await expect(requestJson(send, { url, apiKey: undefined })).rejects.toThrow(
      SAFE_API_MESSAGES.unreachable(url, reason),
    );
  });

  it('names the error itself when it has no cause', async () => {
    const url = fakeServiceUrl();
    const reason = faker.lorem.sentence();
    const { send } = answering({ error: new Error(reason) });
    await expect(requestJson(send, { url, apiKey: undefined })).rejects.toThrow(
      SAFE_API_MESSAGES.unreachable(url, reason),
    );
  });
});

describe('requestJson error answers', () => {
  it.each([
    ['a detail text', (detail: string): unknown => ({ detail })],
    ['field errors', (detail: string): unknown => ({ detail: [{ loc: ['body'], msg: detail, type: 'value_error' }] })],
    ['a message', (detail: string): unknown => ({ code: 1, message: detail })],
  ])('shows the service message of an error answer with %s', async (_name, errorBody) => {
    const url = fakeServiceUrl();
    const status = faker.helpers.arrayElement([400, 404, 409, 422, 500, 503]);
    const detail = faker.lorem.sentence();
    const { send } = answering({ status, body: JSON.stringify(errorBody(detail)) });
    await expect(requestJson(send, { url, apiKey: undefined })).rejects.toThrow(
      SAFE_API_MESSAGES.refused(url, status, detail),
    );
  });

  it('joins several field errors', async () => {
    const url = fakeServiceUrl();
    const messages = faker.helpers.multiple(() => faker.lorem.words(3), { count: 2 });
    const body = JSON.stringify({ detail: messages.map((msg) => ({ loc: [], msg, type: 'value_error' })) });
    const { send } = answering({ status: 422, body });
    await expect(requestJson(send, { url, apiKey: undefined })).rejects.toThrow(
      SAFE_API_MESSAGES.refused(url, 422, messages.join('; ')),
    );
  });

  it.each([
    ['not JSON', faker.lorem.sentence()],
    ['JSON without a message', JSON.stringify({ [faker.string.alpha(8)]: faker.lorem.word() })],
  ])('shows only the status when the error answer is %s', async (_name, body) => {
    const url = fakeServiceUrl();
    const { send } = answering({ status: 500, body });
    await expect(requestJson(send, { url, apiKey: undefined })).rejects.toThrow(
      new Error(SAFE_API_MESSAGES.refused(url, 500, '')),
    );
  });

  it('cuts a long service message to 300 characters', async () => {
    const url = fakeServiceUrl();
    const detail = faker.string.alpha(301);
    const { send } = answering({ status: 400, body: JSON.stringify({ detail }) });
    await expect(requestJson(send, { url, apiKey: undefined })).rejects.toThrow(
      new Error(SAFE_API_MESSAGES.refused(url, 400, detail.slice(0, 300))),
    );
  });
});

describe('requestJson answers', () => {
  it.each([401, 403])('points to the API key on HTTP %i', async (status) => {
    const url = fakeServiceUrl();
    const { send } = answering({ status, body: '' });
    await expect(requestJson(send, { url, apiKey: fakeApiKey() })).rejects.toThrow(
      new Error(`${SAFE_API_MESSAGES.refused(url, status, '')}${SAFE_API_MESSAGES.apiKeyHint}`),
    );
  });

  it('refuses an answer larger than 2 MiB', async () => {
    const url = fakeServiceUrl();
    const { send } = answering({ status: 200, body: `"${'a'.repeat(2 * 1024 * 1024 - 1)}"` });
    await expect(requestJson(send, { url, apiKey: undefined })).rejects.toThrow(
      SAFE_API_MESSAGES.responseTooLarge(url),
    );
  });

  it('stops reading an answer as soon as it passes 2 MiB', async () => {
    const url = fakeServiceUrl();
    const chunkBytes = 1024 * 1024;
    const { http, send } = answering({ status: 200, body: 'a'.repeat(8 * chunkBytes), chunkBytes });
    await expect(requestJson(send, { url, apiKey: undefined })).rejects.toThrow(
      SAFE_API_MESSAGES.responseTooLarge(url),
    );
    expect(http.chunksRead).toBe(3);
  });

  it('reports a connection that drops while the answer arrives', async () => {
    const url = fakeServiceUrl();
    const reason = faker.lorem.sentence();
    const { send } = answering({ status: 200, body: '{', bodyError: new Error(reason) });
    await expect(requestJson(send, { url, apiKey: undefined })).rejects.toThrow(
      SAFE_API_MESSAGES.unreachable(url, reason),
    );
  });

  it('reads an answer without a body as empty', async () => {
    const url = fakeServiceUrl();
    const send: HttpFetch = () => Promise.resolve({ status: 204, ok: true, body: null });
    await expect(requestJson(send, { url, apiKey: undefined })).rejects.toThrow(SAFE_API_MESSAGES.responseNotJson(url));
  });

  it('accepts an answer of exactly 2 MiB', async () => {
    const text = 'a'.repeat(2 * 1024 * 1024 - 2);
    const { send } = answering({ status: 200, body: `"${text}"` });
    expect(await requestJson(send, { url: fakeServiceUrl(), apiKey: undefined })).toBe(text);
  });

  it('refuses a successful answer that is not JSON', async () => {
    const url = fakeServiceUrl();
    const { send } = answering({ status: 200, body: `<${faker.lorem.word()}>` });
    await expect(requestJson(send, { url, apiKey: undefined })).rejects.toThrow(SAFE_API_MESSAGES.responseNotJson(url));
  });
});

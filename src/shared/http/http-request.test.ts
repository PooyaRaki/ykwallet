import { faker } from '@faker-js/faker';
import { FakeHttp } from '#src/testing/fake-http.ts';
import { expect, describe, test as it } from 'vitest';
import { fakeServiceUrl } from '#src/testing/faker.ts';
import type { HttpFetch } from '#src/shared/http/http.types.ts';
import { HTTP_MESSAGES } from '#src/shared/http/http.messages.ts';
import { sendHttpRequest } from '#src/shared/http/http-request.ts';
import type { FakeHttpAnswer } from '#src/testing/fake-services.types.ts';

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
 * A GET request to a random URL with a random header.
 *
 * @returns {{ url: string; method: 'GET'; headers: Record<string, string> }} The request.
 */
function fakeGet(): { url: string; method: 'GET'; headers: Record<string, string> } {
  return { url: fakeServiceUrl(), method: 'GET', headers: { [faker.string.alpha(8)]: faker.lorem.word() } };
}

describe('sendHttpRequest', () => {
  it('sends the method and headers, refusing redirects, with a timeout, and returns the status and text', async () => {
    const request = fakeGet();
    const body = faker.lorem.sentence();
    const status = faker.helpers.arrayElement([200, 404, 500]);
    const { http, send } = answering({ status, body });
    expect(await sendHttpRequest(send, request)).toStrictEqual({ status, ok: status === 200, text: body });
    expect(http.requests).toStrictEqual([
      {
        url: request.url,
        init: { method: 'GET', headers: request.headers, redirect: 'error', signal: expect.any(AbortSignal) },
      },
    ]);
  });

  it('sends a POST with its body', async () => {
    const body = faker.lorem.sentence();
    const { http, send } = answering({ status: 200, body: '' });
    await sendHttpRequest(send, { ...fakeGet(), method: 'POST', body });
    expect(http.requests[0]?.init).toMatchObject({ method: 'POST', body });
  });

  it('reads an answer without a body as empty', async () => {
    const send: HttpFetch = () => Promise.resolve({ status: 204, ok: true, body: null });
    expect(await sendHttpRequest(send, fakeGet())).toStrictEqual({ status: 204, ok: true, text: '' });
  });
});

describe('sendHttpRequest failures', () => {
  it('names the reason fetch keeps in its cause when the server cannot be reached', async () => {
    const request = fakeGet();
    const reason = faker.lorem.sentence();
    const { send } = answering({ error: new TypeError('fetch failed', { cause: new Error(reason) }) });
    await expect(sendHttpRequest(send, request)).rejects.toThrow(HTTP_MESSAGES.unreachable(request.url, reason));
  });

  it('names the error itself when it has no cause', async () => {
    const request = fakeGet();
    const reason = faker.lorem.sentence();
    const { send } = answering({ error: new Error(reason) });
    await expect(sendHttpRequest(send, request)).rejects.toThrow(HTTP_MESSAGES.unreachable(request.url, reason));
  });

  it('reports a connection that drops while the answer arrives', async () => {
    const request = fakeGet();
    const reason = faker.lorem.sentence();
    const { send } = answering({ status: 200, body: '{', bodyError: new Error(reason) });
    await expect(sendHttpRequest(send, request)).rejects.toThrow(HTTP_MESSAGES.unreachable(request.url, reason));
  });
});

describe('sendHttpRequest size limit', () => {
  it('refuses an answer larger than 2 MiB', async () => {
    const request = fakeGet();
    const { send } = answering({ status: 200, body: 'a'.repeat(2 * 1024 * 1024 + 1) });
    await expect(sendHttpRequest(send, request)).rejects.toThrow(HTTP_MESSAGES.responseTooLarge(request.url));
  });

  it('stops reading an answer as soon as it passes 2 MiB', async () => {
    const request = fakeGet();
    const chunkBytes = 1024 * 1024;
    const { http, send } = answering({ status: 200, body: 'a'.repeat(8 * chunkBytes), chunkBytes });
    await expect(sendHttpRequest(send, request)).rejects.toThrow(HTTP_MESSAGES.responseTooLarge(request.url));
    expect(http.chunksRead).toBe(3);
  });

  it('accepts an answer of exactly 2 MiB', async () => {
    const text = 'a'.repeat(2 * 1024 * 1024);
    const { send } = answering({ status: 200, body: text });
    expect((await sendHttpRequest(send, fakeGet())).text).toBe(text);
  });
});

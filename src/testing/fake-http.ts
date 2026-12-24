import type { FakeHttpAnswer, RecordedRequest } from '#src/testing/fake-services.types.ts';
import type { HttpFetch, HttpResponse, HttpRequestInit } from '#src/shared/http/http.types.ts';

/** A network that records each request and answers them in order from a fixed list. */
export class FakeHttp {
  /** The requests received, in order. */
  readonly requests: RecordedRequest[] = [];
  /** How many body chunks the reader took, over every answer. */
  chunksRead = 0;
  /** {@link FakeHttp.send}, as the fetch function a command takes. */
  readonly fetch: HttpFetch;
  private readonly answers: FakeHttpAnswer[];

  /**
   * Creates a network with its answers.
   *
   * @param {readonly FakeHttpAnswer[]} answers - One answer per request, in order.
   */
  constructor(answers: readonly FakeHttpAnswer[]) {
    this.answers = [...answers];
    this.fetch = (url: string, init: HttpRequestInit): Promise<HttpResponse> => this.send(url, init);
  }

  /**
   * Records a request and gives the next answer, as `fetch` would.
   *
   * @param {string} url - Where the request goes.
   * @param {HttpRequestInit} init - The method, headers, body and options.
   *
   * @returns {Promise<HttpResponse>} The next answer.
   * @throws {Error} The answer's error, or when no answer is left.
   */
  async send(url: string, init: HttpRequestInit): Promise<HttpResponse> {
    this.requests.push({ url, init });
    const answer = this.answers.shift();
    if (answer === undefined) {
      throw new Error(`No fake answer left for ${url}`);
    }
    if ('error' in answer) {
      throw answer.error;
    }
    const fixed = 'respond' in answer ? answer.respond(init, url) : answer;
    return await Promise.resolve({
      status: fixed.status,
      ok: fixed.status >= 200 && fixed.status <= 299,
      body: this.stream(fixed),
    });
  }

  /**
   * Streams an answer's body in chunks, counting each one the reader takes.
   *
   * @param {{ body: string; chunkBytes?: number; bodyError?: Error }} answer - The body, its chunk size, and an error
   * to end with.
   *
   * @yields {Uint8Array} The next chunk.
   * @throws {Error} The answer's `bodyError`, once the body has arrived.
   */
  private async *stream(answer: {
    readonly body: string;
    readonly chunkBytes?: number;
    readonly bodyError?: Error;
  }): AsyncGenerator<Uint8Array> {
    const bytes = Buffer.from(answer.body);
    const step = answer.chunkBytes ?? Math.max(bytes.length, 1);
    for (let start = 0; start < bytes.length; start += step) {
      this.chunksRead += 1;
      yield await Promise.resolve(bytes.subarray(start, start + step));
    }
    if (answer.bodyError !== undefined) {
      throw answer.bodyError;
    }
  }
}

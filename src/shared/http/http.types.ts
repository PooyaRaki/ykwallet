/** What one HTTP request sends: the part of `fetch`'s `RequestInit` this tool uses. */
export interface HttpRequestInit {
  readonly method: 'GET' | 'POST';
  readonly headers: Readonly<Record<string, string>>;
  /** JSON text, for a POST only. */
  readonly body?: string;
  /** Always `error`: following a redirect could carry the API key to another host. */
  readonly redirect: 'error';
  /** Aborts the request once its time is up. */
  readonly signal: AbortSignal;
}

/** The part of `fetch`'s `Response` this tool reads. */
export interface HttpResponse {
  /** The HTTP status code. */
  readonly status: number;
  /** Whether the status is in 200 to 299. */
  readonly ok: boolean;
  /** The body, as it arrives; read as a stream, so an answer too large is cut off instead of held whole. */
  readonly body: AsyncIterable<Uint8Array> | null;
}

/** Sends one HTTP request (the global `fetch` in production, a fake in tests). */
export type HttpFetch = (url: string, init: HttpRequestInit) => Promise<HttpResponse>;

/** One bounded HTTP request: no redirect is followed and it times out. */
export interface HttpTextRequest {
  /** The full URL. */
  readonly url: string;
  readonly method: 'GET' | 'POST';
  readonly headers: Readonly<Record<string, string>>;
  /** The body, for a POST only. */
  readonly body?: string;
  /** The error when the answer is larger than accepted; one naming the URL by default. */
  readonly tooLargeMessage?: string | undefined;
}

/** The answer to an {@link HttpTextRequest}, its body read whole. */
export interface HttpTextResponse {
  /** The HTTP status code. */
  readonly status: number;
  /** Whether the status is in 200 to 299. */
  readonly ok: boolean;
  /** The body, decoded as UTF-8; empty when there is none. */
  readonly text: string;
}

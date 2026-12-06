import type { PcscRequest } from '#src/device/pcsc/pcsc-messages.types.ts';
import type { PcscWorkerPort } from '#src/device/pcsc/worker-port.types.ts';

/** The main-thread side of a fake PC/SC worker: records requests and delivers scripted messages. */
export class FakeWorkerPort implements PcscWorkerPort {
  /** Every request posted, with its transfer list. */
  readonly posts: { request: PcscRequest; transfer: readonly ArrayBuffer[] }[] = [];
  /** Number of times `unref` was called. */
  unrefCount = 0;
  private readonly messageListeners: ((message: unknown) => void)[] = [];
  private readonly errorListeners: ((error: Error) => void)[] = [];

  /**
   * Records a request.
   *
   * @param {PcscRequest} request - The request.
   * @param {readonly ArrayBuffer[]} transfer - The buffers moved with it.
   */
  post(request: PcscRequest, transfer: readonly ArrayBuffer[]): void {
    this.posts.push({ request, transfer });
  }

  /**
   * Registers a message listener.
   *
   * @param {(message: unknown) => void} listener - Receives each delivered message.
   */
  onMessage(listener: (message: unknown) => void): void {
    this.messageListeners.push(listener);
  }

  /**
   * Registers a crash listener.
   *
   * @param {(error: Error) => void} listener - Receives the crash error.
   */
  onError(listener: (error: Error) => void): void {
    this.errorListeners.push(listener);
  }

  /** Counts the call. */
  unref(): void {
    this.unrefCount += 1;
  }

  /**
   * Delivers a message as if the worker posted it.
   *
   * @param {unknown} message - The message, well-formed or not.
   */
  deliver(message: unknown): void {
    for (const listener of this.messageListeners) {
      listener(message);
    }
  }

  /**
   * Reports a worker crash.
   *
   * @param {Error} error - The crash.
   */
  crash(error: Error): void {
    for (const listener of this.errorListeners) {
      listener(error);
    }
  }

  /**
   * The last request posted.
   *
   * @returns {PcscRequest | undefined} The request, or `undefined` before the first post.
   */
  lastRequest(): PcscRequest | undefined {
    return this.posts.at(-1)?.request;
  }

  /**
   * The types of the requests posted, in order.
   *
   * @returns {string[]} One type per request.
   */
  requestTypes(): string[] {
    return this.posts.map((post) => post.request.type);
  }
}

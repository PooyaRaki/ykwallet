import type { PcscRequest, PcscWorkerMessage } from '#src/device/pcsc/pcsc-messages.types.ts';

/** The main thread's view of the PC/SC worker. */
export interface PcscWorkerPort {
  /** Sends a request, moving the listed buffers instead of copying them, and wakes the worker at once. */
  readonly post: (request: PcscRequest, transfer: readonly ArrayBuffer[]) => void;
  /** Receives every message the worker posts; the listener validates it. */
  readonly onMessage: (listener: (message: unknown) => void) => void;
  /** Learns that the worker crashed. */
  readonly onError: (listener: (error: Error) => void) => void;
  /** Lets the process exit while the worker finishes its shutdown. */
  readonly unref: () => void;
}

/** The parts of a `node:worker_threads` `Worker` the port uses. */
export interface WorkerHandle {
  readonly postMessage: (message: PcscRequest, transfer: readonly ArrayBuffer[]) => void;
  readonly on: {
    (event: 'message', listener: (message: unknown) => void): unknown;
    (event: 'error', listener: (error: Error) => void): unknown;
  };
  readonly unref: () => void;
}

/** The worker's view of the main thread. */
export interface WorkerChannel {
  /** Takes the next queued request without waiting, or `undefined` when there is none. */
  readonly receive: () => unknown;
  /** Posts an event or reply, moving the listed buffers instead of copying them. */
  readonly send: (message: PcscWorkerMessage, transfer: readonly ArrayBuffer[]) => void;
  /** Sleeps up to `ms` milliseconds, or less when a request arrives. */
  readonly sleep: (ms: number) => void;
}

/** A reply to a request with an id. */
export type PcscReply = Extract<PcscWorkerMessage, { readonly id: number }>;

/** How a reader reaches the worker through its context. */
export interface ReaderLink {
  /** Sends a request built with a fresh id; `onReply` gets its reply. */
  readonly request: (
    build: (id: number) => PcscRequest,
    transfer: readonly ArrayBuffer[],
    onReply: (reply: PcscReply) => void,
  ) => void;
  /** Tells the worker to stop reporting the reader's status, and the context that the reader is closed. */
  readonly unwatch: (reader: string) => void;
}

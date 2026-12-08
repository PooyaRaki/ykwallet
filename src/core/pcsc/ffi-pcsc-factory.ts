import { extname } from 'node:path';
import { Worker } from 'node:worker_threads';
import { FfiPcscContext } from '#src/core/pcsc/ffi-pcsc-context.ts';
import type { PcscContext } from '#src/core/pcsc/pcsc-context.types.ts';
import type { PcscRequest } from '#src/core/pcsc/pcsc-messages.types.ts';
import type { WorkerHandle, PcscWorkerPort } from '#src/core/pcsc/worker-port.types.ts';

/**
 * The URL of the PC/SC worker entry next to a module: `pcsc-worker.ts` when running from source, `pcsc-worker.js`
 * in the bundle.
 *
 * @param {string} moduleUrl - The `import.meta.url` of the calling module.
 *
 * @returns {URL} The worker entry, with the caller's extension.
 */
export function pcscWorkerUrl(moduleUrl: string): URL {
  return new URL(`./pcsc-worker${extname(new URL(moduleUrl).pathname)}`, moduleUrl);
}

/**
 * Wraps a worker in a {@link PcscWorkerPort}. Every request sets the shared wake flag and notifies it, so a worker
 * sleeping between polls picks the request up at once.
 *
 * @param {WorkerHandle} worker - The PC/SC worker.
 * @param {Int32Array} wake - The wake flag shared with the worker (slot 0).
 *
 * @returns {PcscWorkerPort} The main thread's link to the worker.
 */
export function createWorkerPort(worker: WorkerHandle, wake: Int32Array): PcscWorkerPort {
  return {
    post: (request: PcscRequest, transfer: readonly ArrayBuffer[]): void => {
      worker.postMessage(request, transfer);
      Atomics.store(wake, 0, 1);
      Atomics.notify(wake, 0);
    },
    onMessage: (listener: (message: unknown) => void): void => {
      worker.on('message', listener);
    },
    onError: (listener: (error: Error) => void): void => {
      worker.on('error', listener);
    },
    unref: (): void => worker.unref(),
  };
}

/**
 * Creates a PC/SC context backed by a new PC/SC worker thread: the real {@link PcscFactory}.
 *
 * @returns {PcscContext} The context; close it with `closePcscContext` so the worker exits.
 */
export function createFfiPcscContext(): PcscContext {
  const wake = new Int32Array(new SharedArrayBuffer(Int32Array.BYTES_PER_ELEMENT));
  const worker = new Worker(pcscWorkerUrl(import.meta.url), { workerData: { wake } });
  return new FfiPcscContext(createWorkerPort(worker, wake));
}

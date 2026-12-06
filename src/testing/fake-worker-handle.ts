import { EventEmitter } from 'node:events';
import type { WorkerHandle } from '#src/device/pcsc/worker-port.types.ts';
import type { PcscRequest } from '#src/device/pcsc/pcsc-messages.types.ts';

/** A stand-in for a `node:worker_threads` `Worker`: records what is posted, and emits on command. */
export class FakeWorkerHandle extends EventEmitter implements WorkerHandle {
  /** Every message posted, with its transfer list. */
  readonly posted: { message: PcscRequest; transfer: readonly ArrayBuffer[] }[] = [];
  /** Number of times `unref` was called. */
  unrefCount = 0;

  /**
   * Records a message.
   *
   * @param {PcscRequest} message - The request.
   * @param {readonly ArrayBuffer[]} transfer - The buffers moved with it.
   */
  postMessage(message: PcscRequest, transfer: readonly ArrayBuffer[]): void {
    this.posted.push({ message, transfer });
  }

  /** Counts the call. */
  unref(): void {
    this.unrefCount += 1;
  }
}

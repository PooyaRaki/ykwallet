import type { WorkerChannel } from '#src/device/pcsc/worker-port.types.ts';
import type { PcscWorkerMessage } from '#src/device/pcsc/pcsc-messages.types.ts';

/** The worker side of a fake main thread: requests arrive in scripted batches, one batch per tick of the loop. */
export class FakeWorkerChannel implements WorkerChannel {
  /** Every message the loop sent, with its transfer list. */
  readonly sent: { message: PcscWorkerMessage; transfer: readonly ArrayBuffer[] }[] = [];
  /** The duration of each sleep, in milliseconds. */
  readonly sleeps: number[] = [];
  private readonly ticks: unknown[][];

  /**
   * Scripts the requests: batch `n` is received before the loop's `n`-th poll. A last batch holds `shutdown`, so the
   * loop ends.
   *
   * @param {readonly (readonly unknown[])[]} ticks - The requests of each tick, in order.
   */
  constructor(ticks: readonly (readonly unknown[])[]) {
    this.ticks = [...ticks.map((tick) => [...tick]), [{ type: 'shutdown' }]];
  }

  /**
   * Takes the next request of the current tick.
   *
   * @returns {unknown} The request, or `undefined` when the tick has none left.
   */
  receive(): unknown {
    return this.ticks[0]?.shift();
  }

  /**
   * Records a message.
   *
   * @param {PcscWorkerMessage} message - The event or reply.
   * @param {readonly ArrayBuffer[]} transfer - The buffers moved with it.
   */
  send(message: PcscWorkerMessage, transfer: readonly ArrayBuffer[]): void {
    this.sent.push({ message, transfer });
  }

  /**
   * Records the sleep and moves on to the next tick.
   *
   * @param {number} ms - How long the loop asked to sleep.
   */
  sleep(ms: number): void {
    this.sleeps.push(ms);
    this.ticks.shift();
  }
}

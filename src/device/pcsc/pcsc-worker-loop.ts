import type { PcscEngine } from '#src/device/pcsc/pcsc-engine.ts';
import { POLL_INTERVAL_MS } from '#src/device/pcsc/pcsc.constants.ts';
import type { WorkerChannel } from '#src/device/pcsc/worker-port.types.ts';
import { pcscRequestSchema } from '#src/device/pcsc/pcsc-messages.schemas.ts';
import type { PcscWorkerMessage } from '#src/device/pcsc/pcsc-messages.types.ts';

/**
 * Sends one message, moving the response buffer of a `transmitted` reply instead of copying it.
 *
 * @param {WorkerChannel} channel - The link to the main thread.
 * @param {PcscWorkerMessage} message - The event or reply.
 */
function send(channel: WorkerChannel, message: PcscWorkerMessage): void {
  channel.send(message, message.type === 'transmitted' ? [message.response] : []);
}

/**
 * Answers every queued request; a request that fails the schema is dropped.
 *
 * @param {PcscEngine} engine - The PC/SC state.
 * @param {WorkerChannel} channel - The link to the main thread.
 */
function answerRequests(engine: PcscEngine, channel: WorkerChannel): void {
  for (let message = channel.receive(); message !== undefined; message = channel.receive()) {
    const request = pcscRequestSchema.safeParse(message);
    if (request.success) {
      for (const reply of engine.handle(request.data)) {
        send(channel, reply);
      }
    }
  }
}

/**
 * Runs the PC/SC worker until a `shutdown` request: on each tick, answer the queued requests, report reader changes,
 * then sleep until the next request or for {@link POLL_INTERVAL_MS}.
 *
 * @param {PcscEngine} engine - The PC/SC state; closed when this returns.
 * @param {WorkerChannel} channel - The link to the main thread.
 */
export function runWorkerLoop(engine: PcscEngine, channel: WorkerChannel): void {
  answerRequests(engine, channel);
  while (!engine.closed) {
    for (const event of engine.poll()) {
      send(channel, event);
    }
    channel.sleep(POLL_INTERVAL_MS);
    answerRequests(engine, channel);
  }
}

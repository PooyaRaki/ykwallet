// Entry point of the PC/SC worker thread: loads the system PC/SC library and runs the worker loop until shutdown.
import process from 'node:process';
import { selectAbi } from '#src/device/pcsc/pcsc-abi.ts';
import { PcscEngine } from '#src/device/pcsc/pcsc-engine.ts';
import { errorMessage } from '#src/shared/text/error-message.ts';
import { loadPcscNative } from '#src/device/pcsc/pcsc-library.ts';
import { runWorkerLoop } from '#src/device/pcsc/pcsc-worker-loop.ts';
import type { WorkerChannel } from '#src/device/pcsc/worker-port.types.ts';
import { pcscWorkerDataSchema } from '#src/device/pcsc/pcsc-worker.schemas.ts';
import type { PcscWorkerMessage } from '#src/device/pcsc/pcsc-messages.types.ts';
import { parentPort, workerData, type MessagePort, receiveMessageOnPort } from 'node:worker_threads';

if (parentPort === null) {
  throw new Error('pcsc-worker must run as a worker thread');
}
const port: MessagePort = parentPort;
const { wake }: { wake: Int32Array } = pcscWorkerDataSchema.parse(workerData);
const channel: WorkerChannel = {
  receive: (): unknown => receiveMessageOnPort(port)?.message,
  send: (message: PcscWorkerMessage, transfer: readonly ArrayBuffer[]): void =>
    port.postMessage(message, [...transfer]),
  sleep: (ms: number): void => {
    Atomics.wait(wake, 0, 0, ms);
    Atomics.store(wake, 0, 0);
  },
};
try {
  runWorkerLoop(PcscEngine.open(await loadPcscNative(selectAbi(process.platform, process.arch))), channel);
} catch (error) {
  port.postMessage({ type: 'error', message: errorMessage(error) });
}

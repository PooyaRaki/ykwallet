import { EventEmitter } from 'node:events';
import type { PcscContext } from '#src/device/yubikey.types.ts';
import { PCSC_MESSAGES } from '#src/device/pcsc/pcsc.messages.ts';
import { FfiPcscReader } from '#src/device/pcsc/ffi-pcsc-reader.ts';
import { pcscWorkerMessageSchema } from '#src/device/pcsc/pcsc-messages.schemas.ts';
import type { PcscRequest, PcscWorkerMessage } from '#src/device/pcsc/pcsc-messages.types.ts';
import type { PcscReply, ReaderLink, PcscWorkerPort } from '#src/device/pcsc/worker-port.types.ts';

/**
 * Emits an error on an emitter that has an `error` listener; without one, Node would throw it instead.
 *
 * @param {EventEmitter} emitter - The context or reader.
 * @param {Error} error - The error.
 */
function emitError(emitter: EventEmitter, error: Error): void {
  if (emitter.listenerCount('error') > 0) {
    emitter.emit('error', error);
  }
}

/**
 * A PC/SC context backed by the PC/SC worker. It behaves like the `@pokusew/pcsclite` context it replaces: `reader`
 * events for each reader found, a `readers` map, and `close`. Once it and every reader it announced are closed, it
 * shuts the worker down, so nothing keeps the process alive.
 */
export class FfiPcscContext extends EventEmitter implements PcscContext {
  private readonly port: PcscWorkerPort;
  private readonly readerMap = new Map<string, FfiPcscReader>();
  private readonly pending = new Map<number, (reply: PcscReply) => void>();
  private nextId = 1;
  /** `open`; `closed` after `close`; `shutDown` once the worker was told to exit. */
  private phase: 'open' | 'closed' | 'shutDown' = 'open';
  private readonly link: ReaderLink;

  /**
   * Starts listening to the worker.
   *
   * @param {PcscWorkerPort} port - The link to the PC/SC worker.
   */
  constructor(port: PcscWorkerPort) {
    super();
    this.port = port;
    this.link = {
      request: (
        build: (id: number) => PcscRequest,
        transfer: readonly ArrayBuffer[],
        onReply: (reply: PcscReply) => void,
      ): void => {
        const id = this.nextId;
        this.nextId += 1;
        this.pending.set(id, onReply);
        this.port.post(build(id), transfer);
      },
      unwatch: (reader: string): void => {
        this.port.post({ type: 'unwatch', reader }, []);
        this.shutDownWhenIdle();
      },
    };
    port.onMessage((message) => this.receive(message));
    port.onError((error) => this.crash(error));
  }

  /**
   * The readers announced and not unplugged since, by name.
   *
   * @returns {Readonly<Record<string, FfiPcscReader>>} A snapshot of the readers.
   */
  get readers(): Readonly<Record<string, FfiPcscReader>> {
    return Object.fromEntries(this.readerMap);
  }

  /** Stops announcing readers; the worker shuts down once every reader is closed too. */
  close(): void {
    if (this.phase === 'open') {
      this.phase = 'closed';
    }
    this.shutDownWhenIdle();
  }

  /** Tells the worker to exit once the context and every reader are closed, and lets the process exit meanwhile. */
  private shutDownWhenIdle(): void {
    if (this.phase === 'closed' && [...this.readerMap.values()].every((reader) => reader.closed)) {
      this.phase = 'shutDown';
      this.port.post({ type: 'shutdown' }, []);
      this.port.unref();
    }
  }

  /**
   * Handles one message from the worker; one that fails the schema becomes a context error.
   *
   * @param {unknown} message - The message as posted.
   */
  private receive(message: unknown): void {
    const parsed = pcscWorkerMessageSchema.safeParse(message);
    if (parsed.success) {
      this.dispatch(parsed.data);
    } else {
      emitError(this, new Error(PCSC_MESSAGES.malformedMessage));
    }
  }

  /**
   * Routes a valid message: events to the context or a reader, replies to their request.
   *
   * @param {PcscWorkerMessage} message - The message.
   */
  private dispatch(message: PcscWorkerMessage): void {
    switch (message.type) {
      case 'reader':
        this.announce(message.name);
        return;
      case 'status':
        this.readerMap.get(message.reader)?.receiveStatus(message.state);
        return;
      case 'end':
        this.end(message.reader);
        return;
      case 'error':
        this.reportError(message.message, message.reader);
        return;
      default:
        this.reply(message);
    }
  }

  /**
   * Creates and announces a reader, unless the context is closed.
   *
   * @param {string} name - The reader name.
   */
  private announce(name: string): void {
    if (this.phase === 'open') {
      const reader = new FfiPcscReader(name, this.link);
      this.readerMap.set(name, reader);
      this.emit('reader', reader);
    }
  }

  /**
   * Drops an unplugged reader and emits `end` on it.
   *
   * @param {string} name - The reader name.
   */
  private end(name: string): void {
    const reader = this.readerMap.get(name);
    if (reader !== undefined) {
      this.readerMap.delete(name);
      reader.receiveEnd();
      this.shutDownWhenIdle();
    }
  }

  /**
   * Emits a worker error on its reader, or on the context when it names none.
   *
   * @param {string} text - The error message.
   * @param {string} [reader] - The reader it concerns.
   */
  private reportError(text: string, reader?: string): void {
    const target = reader === undefined ? this : this.readerMap.get(reader);
    if (target !== undefined) {
      emitError(target, new Error(text));
    }
  }

  /**
   * Passes a reply to the request with its id; a reply to an unknown id is dropped.
   *
   * @param {PcscReply} reply - The reply.
   */
  private reply(reply: PcscReply): void {
    const onReply = this.pending.get(reply.id);
    this.pending.delete(reply.id);
    onReply?.(reply);
  }

  /**
   * Reports a worker crash and fails every pending request with it.
   *
   * @param {Error} error - The crash.
   */
  private crash(error: Error): void {
    emitError(this, error);
    const pending = [...this.pending];
    this.pending.clear();
    for (const [id, onReply] of pending) {
      onReply({ type: 'failed', id, message: error.message });
    }
  }
}

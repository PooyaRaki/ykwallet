import { EventEmitter } from 'node:events';
import { PCSC_MESSAGES } from '#src/core/pcsc/pcsc.messages.ts';
import type { PcscReader } from '#src/core/pcsc/pcsc-context.types.ts';
import type { PcscReply, ReaderLink } from '#src/core/pcsc/worker-port.types.ts';
import { SCARD_RESET_CARD, SCARD_STATE_PRESENT, SCARD_SHARE_EXCLUSIVE } from '#src/core/pcsc/pcsc.constants.ts';

/**
 * Turns a reply that is not the expected one into an error.
 *
 * @param {PcscReply} reply - The reply received.
 *
 * @returns {Error} The worker's message for `failed`, else an "unexpected reply" error.
 */
function replyError(reply: PcscReply): Error {
  return new Error(reply.type === 'failed' ? reply.message : PCSC_MESSAGES.unexpectedReply);
}

/**
 * A card reader reached through the PC/SC worker. It behaves like a reader of the `@pokusew/pcsclite` addon it
 * replaces: the same events, callbacks and constants. Its owning {@link FfiPcscContext} creates it and feeds it
 * status and end events.
 */
export class FfiPcscReader extends EventEmitter implements PcscReader {
  readonly SCARD_SHARE_EXCLUSIVE = SCARD_SHARE_EXCLUSIVE;
  readonly SCARD_STATE_PRESENT = SCARD_STATE_PRESENT;
  readonly SCARD_RESET_CARD = SCARD_RESET_CARD;
  readonly name: string;
  private readonly link: ReaderLink;
  /** `watching` until {@link close}; then `closed`. */
  private watch: 'watching' | 'closed' = 'watching';

  /**
   * Creates a reader the worker announced.
   *
   * @param {string} name - The reader name PC/SC reports.
   * @param {ReaderLink} link - How requests reach the worker.
   */
  constructor(name: string, link: ReaderLink) {
    super();
    this.name = name;
    this.link = link;
  }

  /**
   * True once {@link close} was called.
   *
   * @returns {boolean} Whether the reader is closed.
   */
  get closed(): boolean {
    return this.watch === 'closed';
  }

  /**
   * Connects to the card, offering T=0 and T=1.
   *
   * @param {{ share_mode: number }} options - The share mode.
   * @param {(error: Error | null, protocol: number) => void} callback - Receives the error, or the protocol.
   */
  connect(options: { share_mode: number }, callback: (error: Error | null, protocol: number) => void): void {
    this.link.request(
      (id) => ({ type: 'connect', id, reader: this.name, shareMode: options.share_mode }),
      [],
      (reply) => (reply.type === 'connected' ? callback(null, reply.protocol) : callback(replyError(reply), 0)),
    );
  }

  /**
   * Disconnects from the card.
   *
   * @param {number} disposition - What to do with the card, e.g. `SCARD_RESET_CARD`.
   * @param {(error: Error | null) => void} callback - Receives the error, or `null`.
   */
  disconnect(disposition: number, callback: (error: Error | null) => void): void {
    this.link.request(
      (id) => ({ type: 'disconnect', id, reader: this.name, disposition }),
      [],
      (reply) => callback(reply.type === 'disconnected' ? null : replyError(reply)),
    );
  }

  /**
   * Sends one APDU. The command is copied once into a buffer that is moved to the worker, never cloned, because it
   * can hold a PIN; the worker zeroes it after use.
   *
   * @param {Buffer} data - The command APDU; the caller keeps owning (and zeroing) it.
   * @param {number} responseLength - The largest response accepted, in bytes.
   * @param {number} _protocol - Ignored: the worker knows the protocol of each connection.
   * @param {(error: Error | null, data: Buffer) => void} callback - Receives the error, or the raw response.
   */
  transmit(
    data: Buffer,
    responseLength: number,
    _protocol: number,
    callback: (error: Error | null, data: Buffer) => void,
  ): void {
    const command = new ArrayBuffer(data.length);
    new Uint8Array(command).set(data);
    this.link.request(
      (id) => ({ type: 'transmit', id, reader: this.name, command, responseLength }),
      [command],
      (reply) =>
        reply.type === 'transmitted'
          ? callback(null, Buffer.from(reply.response))
          : callback(replyError(reply), Buffer.alloc(0)),
    );
  }

  /** Stops the status events; the worker stops watching the reader. Calling it again does nothing. */
  close(): void {
    if (this.watch === 'watching') {
      this.watch = 'closed';
      this.link.unwatch(this.name);
    }
  }

  /**
   * Emits a status change, unless the reader is closed.
   *
   * @param {number} state - The `SCARD_STATE_*` flags.
   */
  receiveStatus(state: number): void {
    if (this.watch === 'watching') {
      this.emit('status', { state });
    }
  }

  /** Emits `end`: the reader was unplugged. */
  receiveEnd(): void {
    this.emit('end');
  }
}

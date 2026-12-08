import { EventEmitter } from 'node:events';
import { PCSC_MESSAGES } from '#src/core/pcsc/pcsc.messages.ts';
import type { PcscReply, PcscReader, ReaderLink } from '#src/core/pcsc/pcsc.types.ts';
import {
  SCARD_RESET_CARD,
  MAX_RESPONSE_BYTES,
  SCARD_STATE_PRESENT,
  SCARD_SHARE_EXCLUSIVE,
} from '#src/core/pcsc/pcsc.constants.ts';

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
 * A card reader reached through the PC/SC worker. Its owning {@link FfiPcscContext} creates it and feeds it status
 * and end events.
 */
export class FfiPcscReader extends EventEmitter implements PcscReader {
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
   * Connects to the card with exclusive access, offering T=0 and T=1.
   *
   * @throws {Error} If PC/SC refuses the connection (e.g. another process holds the card).
   */
  async connect(): Promise<void> {
    const reply = await this.link.request(
      (id) => ({ type: 'connect', id, reader: this.name, shareMode: SCARD_SHARE_EXCLUSIVE }),
      [],
    );
    if (reply.type !== 'connected') {
      throw replyError(reply);
    }
  }

  /**
   * Sends one APDU. The command is copied once into a buffer that is moved to the worker, never cloned, because it
   * can hold a PIN; the worker zeroes it after use.
   *
   * @param {Buffer} apdu - The command APDU; the caller keeps owning (and zeroing) it.
   *
   * @returns {Promise<Buffer>} The raw response, status word included.
   * @throws {Error} If PC/SC fails to transmit.
   */
  async transmit(apdu: Buffer): Promise<Buffer> {
    const command = new ArrayBuffer(apdu.length);
    new Uint8Array(command).set(apdu);
    const reply = await this.link.request(
      (id) => ({ type: 'transmit', id, reader: this.name, command, responseLength: MAX_RESPONSE_BYTES }),
      [command],
    );
    if (reply.type !== 'transmitted') {
      throw replyError(reply);
    }
    return Buffer.from(reply.response);
  }

  /**
   * Disconnects from the card, resetting it so any PIN verification is dropped.
   *
   * @throws {Error} If PC/SC fails to disconnect.
   */
  async disconnect(): Promise<void> {
    const reply = await this.link.request(
      (id) => ({ type: 'disconnect', id, reader: this.name, disposition: SCARD_RESET_CARD }),
      [],
    );
    if (reply.type !== 'disconnected') {
      throw replyError(reply);
    }
  }

  /** Stops the status events; the worker stops watching the reader. Calling it again does nothing. */
  close(): void {
    if (this.watch === 'watching') {
      this.watch = 'closed';
      this.link.unwatch(this.name);
    }
  }

  /**
   * Emits whether a card is present, unless the reader is closed.
   *
   * @param {number} state - The `SCARD_STATE_*` flags the worker reported.
   */
  receiveStatus(state: number): void {
    if (this.watch === 'watching') {
      this.emit('status', (state & SCARD_STATE_PRESENT) !== 0);
    }
  }

  /** Emits `end`: the reader was unplugged. */
  receiveEnd(): void {
    this.emit('end');
  }
}

import { PCSC_MESSAGES } from '#src/core/pcsc/pcsc.messages.ts';
import { HEX_RADIX } from '#src/shared/encoding/encoding.constants.ts';
import type {
  PcscNative,
  KnownReader,
  PcscRequest,
  ConnectedCard,
  PcscWorkerMessage,
  ReaderStateUpdate,
} from '#src/core/pcsc/pcsc.types.ts';
import {
  SCARD_S_SUCCESS,
  SCARD_CODE_NAMES,
  SCARD_LEAVE_CARD,
  SCARD_STATE_MASK,
  SCARD_E_NO_SERVICE,
  SCARD_STATE_CHANGED,
  SCARD_STATE_UNAWARE,
  STATUS_CODE_HEX_DIGITS,
  SCARD_E_SERVICE_STOPPED,
  SCARD_W_SECURITY_VIOLATION,
} from '#src/core/pcsc/pcsc.constants.ts';

/**
 * Turns a failing PC/SC status code into an error a user can act on.
 *
 * @param {number} code - The status code, unsigned 32-bit.
 * @param {string} operation - The PC/SC function that returned it, e.g. `SCardConnect`.
 *
 * @returns {Error} How to start the service, why access was denied, or the operation with the code's name (or hex).
 */
export function pcscError(code: number, operation: string): Error {
  if (code === SCARD_E_NO_SERVICE || code === SCARD_E_SERVICE_STOPPED) {
    return new Error(PCSC_MESSAGES.noService);
  }
  if (code === SCARD_W_SECURITY_VIOLATION) {
    return new Error(PCSC_MESSAGES.securityViolation);
  }
  const name =
    SCARD_CODE_NAMES.get(code) ?? `0x${code.toString(HEX_RADIX).toUpperCase().padStart(STATUS_CODE_HEX_DIGITS, '0')}`;
  return new Error(PCSC_MESSAGES.failed(operation, name));
}

/**
 * The PC/SC worker's state: the context, the readers it announced and the open card connections. It only calls
 * {@link PcscNative}, so it runs in tests against a fake; the worker entry drives it.
 */
export class PcscEngine {
  private readonly native: PcscNative;
  private readonly context: bigint;
  private readonly readers = new Map<string, KnownReader>();
  private readonly cards = new Map<string, ConnectedCard>();
  /** `open` while polling; `serviceGone` after the service stopped; `closed` after `shutdown`. */
  private phase: 'open' | 'serviceGone' | 'closed' = 'open';

  /**
   * Wraps an open context.
   *
   * @param {PcscNative} native - The PC/SC calls.
   * @param {bigint} context - The context `establishContext` returned.
   */
  private constructor(native: PcscNative, context: bigint) {
    this.native = native;
    this.context = context;
  }

  /**
   * Opens a PC/SC context.
   *
   * @param {PcscNative} native - The PC/SC calls.
   *
   * @returns {PcscEngine} An engine that has announced no reader yet.
   * @throws {Error} If the context cannot be opened (e.g. the service is not running).
   */
  static open(native: PcscNative): PcscEngine {
    const context = native.establishContext();
    if (!context.ok) {
      throw pcscError(context.code, 'SCardEstablishContext');
    }
    return new PcscEngine(native, context.value);
  }

  /**
   * True once a `shutdown` request released everything; the worker then exits.
   *
   * @returns {boolean} Whether the engine is closed.
   */
  get closed(): boolean {
    return this.phase === 'closed';
  }

  /**
   * Answers one request.
   *
   * @param {PcscRequest} request - The request from the main thread.
   *
   * @returns {PcscWorkerMessage[]} The reply, if the request has an id; none for `unwatch` and `shutdown`.
   */
  handle(request: PcscRequest): PcscWorkerMessage[] {
    switch (request.type) {
      case 'connect':
        return [this.connect(request.id, request.reader, request.shareMode)];
      case 'transmit':
        return [this.transmit(request.id, request.reader, request.command, request.responseLength)];
      case 'disconnect':
        return [this.disconnect(request.id, request.reader, request.disposition)];
      case 'unwatch':
        this.unwatch(request.reader);
        return [];
      default:
        this.shutdown();
        return [];
    }
  }

  /**
   * Checks, without waiting, for readers that came or went and for status changes of the watched readers. A stopped
   * service is reported once as a context error and ends polling; any other failure is retried on the next poll.
   *
   * @returns {PcscWorkerMessage[]} `end`, `reader` and `status` events, in that order, or one context error.
   */
  poll(): PcscWorkerMessage[] {
    if (this.phase !== 'open') {
      return [];
    }
    const listed = this.native.listReaders(this.context);
    if (!listed.ok) {
      return this.failure(listed.code);
    }
    const events = [...this.forgetGone(new Set(listed.value)), ...this.announceNew(listed.value)];
    return [...events, ...this.pollStatus()];
  }

  /**
   * Checks, without waiting, for status changes of the watched readers.
   *
   * @returns {PcscWorkerMessage[]} One `status` event per changed reader, or the poll failure's events.
   */
  private pollStatus(): PcscWorkerMessage[] {
    const queries = [...this.readers]
      .filter(([, reader]) => reader.watched)
      .map(([name, reader]) => ({ name, currentState: reader.state }));
    const changes = this.native.getStatusChange(this.context, queries);
    if (!changes.ok) {
      return this.failure(changes.code);
    }
    return changes.value.flatMap((change: ReaderStateUpdate): PcscWorkerMessage[] => this.recordStatus(change));
  }

  /**
   * Records the new state of a reader, for the next poll to wait on.
   *
   * @param {ReaderStateUpdate} change - The reader's new state, as PC/SC reported it.
   *
   * @returns {PcscWorkerMessage[]} The `status` event, or nothing for a reader no longer tracked.
   */
  private recordStatus(change: ReaderStateUpdate): PcscWorkerMessage[] {
    const reader = this.readers.get(change.name);
    if (reader === undefined) {
      return [];
    }
    reader.state = change.eventState;
    return [
      { type: 'status', reader: change.name, state: change.eventState & SCARD_STATE_MASK & ~SCARD_STATE_CHANGED },
    ];
  }

  /**
   * Turns a failed poll into events: a stopped service ends polling with one context error.
   *
   * @param {number} code - The failing status code.
   *
   * @returns {PcscWorkerMessage[]} The context error, or nothing for a failure the next poll retries.
   */
  private failure(code: number): PcscWorkerMessage[] {
    if (code !== SCARD_E_NO_SERVICE && code !== SCARD_E_SERVICE_STOPPED) {
      return [];
    }
    this.phase = 'serviceGone';
    return [{ type: 'error', message: pcscError(code, 'SCardListReaders').message }];
  }

  /**
   * Forgets the readers no longer listed, with their card connections (the handles died with the reader).
   *
   * @param {ReadonlySet<string>} listed - The reader names PC/SC lists now.
   *
   * @returns {PcscWorkerMessage[]} One `end` event per reader that went away.
   */
  private forgetGone(listed: ReadonlySet<string>): PcscWorkerMessage[] {
    const gone = [...this.readers.keys()].filter((name) => !listed.has(name));
    for (const name of gone) {
      this.readers.delete(name);
      this.cards.delete(name);
    }
    return gone.map((name) => ({ type: 'end', reader: name }));
  }

  /**
   * Starts tracking the readers not seen before; their first status comes from the same poll.
   *
   * @param {readonly string[]} listed - The reader names PC/SC lists now.
   *
   * @returns {PcscWorkerMessage[]} One `reader` event per new reader.
   */
  private announceNew(listed: readonly string[]): PcscWorkerMessage[] {
    const added = listed.filter((name) => !this.readers.has(name));
    for (const name of added) {
      this.readers.set(name, { state: SCARD_STATE_UNAWARE, watched: true });
    }
    return added.map((name) => ({ type: 'reader', name }));
  }

  /**
   * Connects to the card in a reader, or reuses the open connection.
   *
   * @param {number} id - The request id.
   * @param {string} reader - The reader name.
   * @param {number} shareMode - The share mode.
   *
   * @returns {PcscWorkerMessage} `connected` with the protocol, or `failed`.
   */
  private connect(id: number, reader: string, shareMode: number): PcscWorkerMessage {
    const open = this.cards.get(reader);
    if (open !== undefined) {
      return { type: 'connected', id, protocol: open.protocol };
    }
    const card = this.native.connect(this.context, reader, shareMode);
    if (!card.ok) {
      return { type: 'failed', id, message: pcscError(card.code, 'SCardConnect').message };
    }
    this.cards.set(reader, card.value);
    return { type: 'connected', id, protocol: card.value.protocol };
  }

  /**
   * Sends one APDU to the card in a reader; the command bytes are zeroed afterwards on every path.
   *
   * @param {number} id - The request id.
   * @param {string} reader - The reader name.
   * @param {ArrayBuffer} command - The APDU; transferred to this thread, zeroed here.
   * @param {number} responseLength - The largest response accepted, in bytes.
   *
   * @returns {PcscWorkerMessage} `transmitted` with the response, or `failed`.
   */
  private transmit(id: number, reader: string, command: ArrayBuffer, responseLength: number): PcscWorkerMessage {
    const bytes = new Uint8Array(command);
    try {
      return this.transmitBytes(id, reader, bytes, responseLength);
    } finally {
      bytes.fill(0);
    }
  }

  /**
   * Sends one APDU to the card in a reader.
   *
   * @param {number} id - The request id.
   * @param {string} reader - The reader name.
   * @param {Uint8Array} bytes - The APDU; the caller zeroes it.
   * @param {number} responseLength - The largest response accepted, in bytes.
   *
   * @returns {PcscWorkerMessage} `transmitted` with the response, or `failed`.
   */
  private transmitBytes(id: number, reader: string, bytes: Uint8Array, responseLength: number): PcscWorkerMessage {
    const card = this.cards.get(reader);
    if (card === undefined) {
      return { type: 'failed', id, message: PCSC_MESSAGES.notConnected };
    }
    const result = this.native.transmit(card, bytes, responseLength);
    if (!result.ok) {
      return { type: 'failed', id, message: pcscError(result.code, 'SCardTransmit').message };
    }
    const response = new ArrayBuffer(result.value.length);
    new Uint8Array(response).set(result.value);
    return { type: 'transmitted', id, response };
  }

  /**
   * Disconnects from the card in a reader; without a connection there is nothing to do.
   *
   * @param {number} id - The request id.
   * @param {string} reader - The reader name.
   * @param {number} disposition - What to do with the card, e.g. `SCARD_RESET_CARD`.
   *
   * @returns {PcscWorkerMessage} `disconnected`, or `failed`.
   */
  private disconnect(id: number, reader: string, disposition: number): PcscWorkerMessage {
    const card = this.cards.get(reader);
    if (card === undefined) {
      return { type: 'disconnected', id };
    }
    this.cards.delete(reader);
    const code = this.native.disconnect(card.handle, disposition);
    return code === SCARD_S_SUCCESS
      ? { type: 'disconnected', id }
      : { type: 'failed', id, message: pcscError(code, 'SCardDisconnect').message };
  }

  /**
   * Stops reporting the status of a reader.
   *
   * @param {string} reader - The reader name.
   */
  private unwatch(reader: string): void {
    const known = this.readers.get(reader);
    if (known !== undefined) {
      known.watched = false;
    }
  }

  /** Leaves every connected card as it is, releases the context, and closes the engine. */
  private shutdown(): void {
    for (const card of this.cards.values()) {
      this.native.disconnect(card.handle, SCARD_LEAVE_CARD);
    }
    this.cards.clear();
    this.native.releaseContext(this.context);
    this.phase = 'closed';
  }
}

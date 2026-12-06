import { faker } from '@faker-js/faker';
import type {
  PcscNative,
  PcscResult,
  ConnectedCard,
  ReaderStateQuery,
  ReaderStateUpdate,
} from '#src/device/pcsc/pcsc.types.ts';
import {
  SCARD_S_SUCCESS,
  SCARD_PROTOCOL_T1,
  SCARD_STATE_EMPTY,
  SCARD_STATE_CHANGED,
  SCARD_STATE_PRESENT,
  SCARD_STATE_UNAWARE,
} from '#src/device/pcsc/pcsc.constants.ts';

/** The calls of {@link PcscNative} a test can make fail once. */
type FailingCall = 'establishContext' | 'listReaders' | 'getStatusChange' | 'connect' | 'transmit' | 'disconnect';

/** An in-memory PC/SC library: readers come and go on command, and every call is recorded. */
export class FakePcscNative implements PcscNative {
  /** The context handle `establishContext` returns. */
  readonly context: bigint = faker.number.bigInt({ min: 1n, max: 2n ** 31n });
  /** Readers passed to `connect`, with their share mode. */
  readonly connects: { reader: string; shareMode: number }[] = [];
  /** A copy of each command passed to `transmit`, taken before the engine zeroes it. */
  readonly commands: Buffer[] = [];
  /** Handles and dispositions passed to `disconnect`. */
  readonly disconnects: { handle: bigint; disposition: number }[] = [];
  /** Contexts passed to `releaseContext`. */
  readonly released: bigint[] = [];
  /** What the card answers to every command. */
  reply: Buffer = Buffer.alloc(0);
  private readonly states = new Map<string, number>();
  private readonly failures = new Map<FailingCall, number>();

  /**
   * Plugs in a reader.
   *
   * @param {string} name - The reader name.
   * @param {boolean} [present] - Whether a card is in it (default `false`).
   */
  plugReader(name: string, present?: boolean): void {
    this.states.set(name, present === true ? SCARD_STATE_PRESENT : SCARD_STATE_EMPTY);
  }

  /**
   * Unplugs a reader.
   *
   * @param {string} name - The reader name.
   */
  unplugReader(name: string): void {
    this.states.delete(name);
  }

  /**
   * Inserts or removes the card of a plugged-in reader.
   *
   * @param {string} name - The reader name.
   * @param {boolean} present - Whether a card is in it.
   */
  setPresent(name: string, present: boolean): void {
    this.plugReader(name, present);
  }

  /**
   * Makes the next call of a function fail.
   *
   * @param {FailingCall} call - The function.
   * @param {number} code - The status code it returns.
   */
  failNext(call: FailingCall, code: number): void {
    this.failures.set(call, code);
  }

  /**
   * Opens the context, or fails once as scripted.
   *
   * @returns {PcscResult<bigint>} {@link context}, or the scripted code.
   */
  establishContext(): PcscResult<bigint> {
    return this.result('establishContext', () => this.context);
  }

  /**
   * Records the release.
   *
   * @param {bigint} context - The context.
   *
   * @returns {number} `SCARD_S_SUCCESS`.
   */
  releaseContext(context: bigint): number {
    this.released.push(context);
    return SCARD_S_SUCCESS;
  }

  /**
   * Lists the plugged-in readers, or fails once as scripted.
   *
   * @param {bigint} _context - Ignored.
   *
   * @returns {PcscResult<string[]>} The reader names.
   */
  listReaders(_context: bigint): PcscResult<string[]> {
    return this.result('listReaders', () => [...this.states.keys()]);
  }

  /**
   * Reports the readers whose state differs from the one given (the `CHANGED` flag ignored), or fails once.
   *
   * @param {bigint} _context - Ignored.
   * @param {readonly ReaderStateQuery[]} readers - The readers and the states the caller saw.
   *
   * @returns {PcscResult<ReaderStateUpdate[]>} The changed readers, with `CHANGED` set.
   */
  getStatusChange(_context: bigint, readers: readonly ReaderStateQuery[]): PcscResult<ReaderStateUpdate[]> {
    return this.result('getStatusChange', () =>
      readers.flatMap((reader) => {
        const state = this.states.get(reader.name);
        const seen = reader.currentState & ~SCARD_STATE_CHANGED;
        return state === undefined || (state === seen && seen !== SCARD_STATE_UNAWARE)
          ? []
          : [{ name: reader.name, eventState: state | SCARD_STATE_CHANGED }];
      }),
    );
  }

  /**
   * Records the connection and opens it with T=1, or fails once as scripted.
   *
   * @param {bigint} _context - Ignored.
   * @param {string} reader - The reader name.
   * @param {number} shareMode - The share mode.
   *
   * @returns {PcscResult<ConnectedCard>} A random handle and T=1.
   */
  connect(_context: bigint, reader: string, shareMode: number): PcscResult<ConnectedCard> {
    this.connects.push({ reader, shareMode });
    return this.result('connect', () => ({
      handle: faker.number.bigInt({ min: 1n, max: 2n ** 31n }),
      protocol: SCARD_PROTOCOL_T1,
    }));
  }

  /**
   * Records a copy of the command and answers {@link reply}, or fails once as scripted.
   *
   * @param {ConnectedCard} _card - Ignored.
   * @param {Uint8Array} command - The APDU.
   * @param {number} _responseLength - Ignored.
   *
   * @returns {PcscResult<Uint8Array>} A copy of {@link reply}.
   */
  transmit(_card: ConnectedCard, command: Uint8Array, _responseLength: number): PcscResult<Uint8Array> {
    this.commands.push(Buffer.from(command));
    return this.result('transmit', () => Uint8Array.from(this.reply));
  }

  /**
   * Records the disconnection, or fails once as scripted.
   *
   * @param {bigint} handle - The card handle.
   * @param {number} disposition - What to do with the card.
   *
   * @returns {number} `SCARD_S_SUCCESS`, or the scripted code.
   */
  disconnect(handle: bigint, disposition: number): number {
    this.disconnects.push({ handle, disposition });
    const result = this.result('disconnect', () => SCARD_S_SUCCESS);
    return result.ok ? result.value : result.code;
  }

  /**
   * Answers a call: the scripted failure once, else the value.
   *
   * @param {FailingCall} call - The function being called.
   * @param {() => T} value - Builds the value on success.
   *
   * @returns {PcscResult<T>} The value, or the scripted code.
   */
  private result<T>(call: FailingCall, value: () => T): PcscResult<T> {
    const code = this.failures.get(call);
    if (code === undefined) {
      return { ok: true, value: value() };
    }
    this.failures.delete(call);
    return { ok: false, code };
  }
}

import { EventEmitter } from 'node:events';
import type { PcscReader } from '#src/core/pcsc/pcsc.types.ts';
import type { FakeReaderOptions } from '#src/testing/testing.types.ts';

/** A fake PC/SC reader. */
export class FakeReader extends EventEmitter implements PcscReader {
  readonly name: string;
  /** Number of times connect was called. */
  connectCount = 0;
  /** Number of times disconnect was called. */
  disconnectCount = 0;
  /** True while connected. */
  connected = false;
  private readonly options: FakeReaderOptions;

  /**
   * Creates a reader with no card status yet.
   *
   * @param {string} name - The reader name PC/SC reports.
   * @param {FakeReaderOptions} [options] - The card behind the reader, and errors to fail connect or disconnect with.
   */
  constructor(name: string, options: FakeReaderOptions = {}) {
    super();
    this.name = name;
    this.options = options;
  }

  /**
   * Counts the call and connects, or fails with `connectError`.
   *
   * @throws {Error} The `connectError` option, when set.
   */
  async connect(): Promise<void> {
    this.connectCount += 1;
    await Promise.resolve();
    if (this.options.connectError !== undefined) {
      throw this.options.connectError;
    }
    this.connected = true;
  }

  /**
   * Counts the call and disconnects, failing with `disconnectError` if set.
   *
   * @throws {Error} The `disconnectError` option, when set.
   */
  async disconnect(): Promise<void> {
    this.disconnectCount += 1;
    this.connected = false;
    await Promise.resolve();
    if (this.options.disconnectError !== undefined) {
      throw this.options.disconnectError;
    }
  }

  /**
   * Forwards an APDU to the fake card; fails when no card is set or the reader is not connected.
   *
   * @param {Buffer} apdu - The command APDU.
   *
   * @returns {Promise<Buffer>} The card's response.
   * @throws {Error} "Card Reader not connected" without a card or a connection.
   */
  async transmit(apdu: Buffer): Promise<Buffer> {
    const { card } = this.options;
    if (card === undefined || !this.connected) {
      throw new Error('Card Reader not connected');
    }
    return await card.transmit(Buffer.from(apdu));
  }

  /**
   * Emits a status with or without a card isPresent.
   *
   * @param {boolean} isPresent - Whether a card is inserted.
   */
  setCardPresent(isPresent: boolean): void {
    this.emit('status', isPresent);
  }
}

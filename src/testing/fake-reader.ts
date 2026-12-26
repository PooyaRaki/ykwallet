import { EventEmitter } from 'node:events';
import type { PcscReader } from '#src/core/pcsc/pcsc.types.ts';
import type { FakeReaderOptions } from '#src/testing/testing.types.ts';
import { FAKE_CARD_RESPONSE } from '#src/testing/testing.constants.ts';

/** Instruction byte of SELECT. */
const SELECT_INS = 0xa4;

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
  /** SELECTs sent on this connection; a card reset drops the selection, so connecting starts again at 0. */
  private selectCount = 0;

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
    this.selectCount = 0;
  }

  /**
   * Counts the call and disconnects, which resets the card, failing with `disconnectError` if set.
   *
   * @throws {Error} The `disconnectError` option, when set.
   */
  async disconnect(): Promise<void> {
    this.disconnectCount += 1;
    this.connected = false;
    this.options.card?.reset?.();
    await Promise.resolve();
    if (this.options.disconnectError !== undefined) {
      throw this.options.disconnectError;
    }
  }

  /**
   * Forwards an APDU to the fake card; fails when no card is set or the reader is not connected. Until the connection
   * sends SELECT, every other command is refused with 6D00, as none is known without an application.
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
    if (apdu[1] === SELECT_INS) {
      this.selectCount += 1;
    }
    return this.selectCount > 0 ? await card.transmit(Buffer.from(apdu)) : FAKE_CARD_RESPONSE.UNKNOWN_COMMAND;
  }

  /**
   * Emits a status with or without a card present.
   *
   * @param {boolean} isPresent - Whether a card is inserted.
   */
  setCardPresent(isPresent: boolean): void {
    this.emit('status', isPresent);
  }
}

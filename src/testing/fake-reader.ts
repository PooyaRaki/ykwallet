import { EventEmitter } from 'node:events';
import { asError } from '#src/testing/as-error.ts';
import type { FakeReaderOptions } from '#src/testing/testing.types.ts';
import type { PcscReader, PcscReaderStatus } from '#src/device/yubikey.types.ts';

/** A fake PC/SC reader. */
export class FakeReader extends EventEmitter implements PcscReader {
  // biome-ignore lint/style/useNamingConvention: constant name is defined by @pokusew/pcsclite.
  readonly SCARD_SHARE_EXCLUSIVE = 1;
  // biome-ignore lint/style/useNamingConvention: constant name is defined by @pokusew/pcsclite.
  readonly SCARD_STATE_PRESENT = 0x20;
  // biome-ignore lint/style/useNamingConvention: constant name is defined by @pokusew/pcsclite.
  readonly SCARD_RESET_CARD = 1;
  readonly name: string;
  /** Share modes passed to connect. */
  readonly shareModes: number[] = [];
  /** Dispositions passed to disconnect. */
  readonly dispositions: number[] = [];
  /** True while connected. */
  connected = false;
  /** Number of times close was called. */
  closeCount = 0;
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
   * Records the share mode and connects on the next microtask, or fails with `connectError`.
   *
   * @param {{ share_mode: number }} options - The connect options.
   * @param {(error: Error | null, protocol: number) => void} callback - Receives the error or protocol 2.
   */
  // biome-ignore lint/style/useNamingConvention: option name is defined by @pokusew/pcsclite.
  connect(options: { share_mode: number }, callback: (error: Error | null, protocol: number) => void): void {
    this.shareModes.push(options.share_mode);
    queueMicrotask(() => {
      if (this.options.connectError === undefined) {
        this.connected = true;
        callback(null, 2);
      } else {
        callback(this.options.connectError, 0);
      }
    });
  }

  /**
   * Records the disposition and disconnects, failing with `disconnectError` if set.
   *
   * @param {number} disposition - What to do with the card, e.g. `SCARD_RESET_CARD`.
   * @param {(error: Error | null) => void} callback - Receives the error, or `null`.
   */
  disconnect(disposition: number, callback: (error: Error | null) => void): void {
    this.dispositions.push(disposition);
    this.connected = false;
    queueMicrotask(() => callback(this.options.disconnectError ?? null));
  }

  /**
   * Forwards an APDU to the fake card; fails when no card is set or the reader is not connected.
   *
   * @param {Buffer} data - The command APDU.
   * @param {number} _responseLength - Ignored.
   * @param {number} _protocol - Ignored.
   * @param {(error: Error | null, data: Buffer) => void} callback - Receives the error or the card's response.
   */
  transmit(
    data: Buffer,
    _responseLength: number,
    _protocol: number,
    callback: (error: Error | null, data: Buffer) => void,
  ): void {
    const { card } = this.options;
    if (card === undefined || !this.connected) {
      callback(new Error('Card Reader not connected'), Buffer.alloc(0));
      return;
    }
    card.transmit(Buffer.from(data)).then(
      (response) => callback(null, response),
      (error: unknown) => callback(asError(error), Buffer.alloc(0)),
    );
  }

  /** Counts the close. */
  close(): void {
    this.closeCount += 1;
  }

  /**
   * Emits a status with or without a card present.
   *
   * @param {boolean} present - Whether a card is inserted.
   */
  setCardPresent(present: boolean): void {
    const status: PcscReaderStatus = { state: present ? this.SCARD_STATE_PRESENT : 0 };
    this.emit('status', status);
  }
}

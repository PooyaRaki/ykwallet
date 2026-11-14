// Test double for a @pokusew/pcsclite card reader. Only imported by tests.
import { EventEmitter } from 'node:events';
import type { FakeCard } from './fake-card.ts';
import type { PcscReader, PcscReaderStatus } from '../types/yubikey.types.ts';

/** Behaviour of a fake reader. */
export interface FakeReaderOptions {
  /** Card behind the reader. */
  readonly card?: FakeCard;
  /** Error returned by connect (e.g. a sharing violation). */
  readonly connectError?: Error;
  /** Error returned by disconnect. */
  readonly disconnectError?: Error;
}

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
  private readonly options: FakeReaderOptions;

  /**
   * @param name - Reader name.
   * @param options - Behaviour.
   */
  constructor(name: string, options: FakeReaderOptions = {}) {
    super();
    this.name = name;
    this.options = options;
  }

  /**
   * Fake connect.
   *
   * @param options - Connect options.
   * @param options.share_mode - Share mode.
   * @param callback - Completion callback.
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
   * Fake disconnect.
   *
   * @param disposition - Disposition.
   * @param callback - Completion callback.
   */
  disconnect(disposition: number, callback: (error: Error | null) => void): void {
    this.dispositions.push(disposition);
    this.connected = false;
    queueMicrotask(() => callback(this.options.disconnectError ?? null));
  }

  /**
   * Fake transmit, forwarded to the fake card.
   *
   * @param data - APDU.
   * @param _responseLength - Ignored.
   * @param _protocol - Ignored.
   * @param callback - Completion callback.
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
      (error: unknown) => callback(error as Error, Buffer.alloc(0)),
    );
  }

  /**
   * Emits a status with or without a card present.
   *
   * @param present - Whether a card is present.
   */
  setCardPresent(present: boolean): void {
    const status: PcscReaderStatus = { state: present ? this.SCARD_STATE_PRESENT : 0 };
    this.emit('status', status);
  }
}

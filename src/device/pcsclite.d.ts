// Type declarations for @pokusew/pcsclite, which ships none.
declare module '@pokusew/pcsclite' {
  import type { EventEmitter } from 'node:events';

  namespace pcsclite {
    interface ReaderStatus {
      state: number;
      atr?: Buffer;
    }

    interface ConnectOptions {
      share_mode?: number;
      protocol?: number;
    }

    interface CardReader extends EventEmitter {
      readonly name: string;
      readonly state: number;
      readonly connected: boolean;

      readonly SCARD_SHARE_SHARED: number;
      readonly SCARD_SHARE_EXCLUSIVE: number;
      readonly SCARD_SHARE_DIRECT: number;
      readonly SCARD_STATE_PRESENT: number;
      readonly SCARD_STATE_EMPTY: number;
      readonly SCARD_LEAVE_CARD: number;
      readonly SCARD_RESET_CARD: number;
      readonly SCARD_UNPOWER_CARD: number;
      readonly SCARD_EJECT_CARD: number;

      /**
       * Connects to the card in the reader.
       *
       * @param {ConnectOptions} options - Share mode and preferred protocol.
       * @param {(err: Error | null, protocol: number) => void} cb - Receives the error or the negotiated protocol.
       */
      connect(options: ConnectOptions, cb: (err: Error | null, protocol: number) => void): void;
      /**
       * Disconnects from the card.
       *
       * @param {number} disposition - What to do with the card, e.g. `SCARD_RESET_CARD`.
       * @param {(err: Error | null) => void} cb - Receives the error, or `null`.
       */
      disconnect(disposition: number, cb: (err: Error | null) => void): void;
      /**
       * Sends an APDU to the connected card.
       *
       * @param {Buffer} data - The command APDU.
       * @param {number} resLen - The largest response accepted, in bytes.
       * @param {number} protocol - The protocol returned by `connect`.
       * @param {(err: Error | null, data: Buffer) => void} cb - Receives the error or the raw response.
       */
      transmit(data: Buffer, resLen: number, protocol: number, cb: (err: Error | null, data: Buffer) => void): void;
      /** Stops watching the reader. */
      close(): void;

      /**
       * Listens for card insertion and removal.
       *
       * @param {'status'} event - The event name.
       * @param {(status: ReaderStatus) => void} listener - Receives the new reader status.
       *
       * @returns {this} The reader, for chaining.
       */
      on(event: 'status', listener: (status: ReaderStatus) => void): this;
      /**
       * Listens for reader errors; without a listener an error crashes the process.
       *
       * @param {'error'} event - The event name.
       * @param {(err: Error) => void} listener - Receives the error.
       *
       * @returns {this} The reader, for chaining.
       */
      on(event: 'error', listener: (err: Error) => void): this;
      /**
       * Listens for the reader being unplugged.
       *
       * @param {'end'} event - The event name.
       * @param {() => void} listener - Called once the reader is gone.
       *
       * @returns {this} The reader, for chaining.
       */
      on(event: 'end', listener: () => void): this;
    }

    interface PCSCLite extends EventEmitter {
      /**
       * Listens for readers being plugged in (and for those present at start).
       *
       * @param {'reader'} event - The event name.
       * @param {(reader: CardReader) => void} listener - Receives the new reader.
       *
       * @returns {this} The context, for chaining.
       */
      on(event: 'reader', listener: (reader: CardReader) => void): this;
      /**
       * Listens for PC/SC errors.
       *
       * @param {'error'} event - The event name.
       * @param {(err: Error) => void} listener - Receives the error.
       *
       * @returns {this} The context, for chaining.
       */
      on(event: 'error', listener: (err: Error) => void): this;
      /** The readers announced and not unplugged since, by name. */
      readonly readers: Record<string, CardReader>;
      /** Releases the PC/SC context. It does not close the readers. */
      close(): void;
    }
  }

  /**
   * Creates a PC/SC context that announces readers.
   *
   * @returns {pcsclite.PCSCLite} The context; the caller must close it.
   */
  function pcsclite(): pcsclite.PCSCLite;
  export = pcsclite;
}

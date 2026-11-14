// Type declarations for @pokusew/pcsclite (the package ships none). Covers only the API this project uses.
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

      connect(options: ConnectOptions, cb: (err: Error | null, protocol: number) => void): void;
      disconnect(disposition: number, cb: (err: Error | null) => void): void;
      transmit(data: Buffer, resLen: number, protocol: number, cb: (err: Error | null, data: Buffer) => void): void;
      close(): void;

      on(event: 'status', listener: (status: ReaderStatus) => void): this;
      on(event: 'error', listener: (err: Error) => void): this;
      on(event: 'end', listener: () => void): this;
    }

    interface PCSCLite extends EventEmitter {
      on(event: 'reader', listener: (reader: CardReader) => void): this;
      on(event: 'error', listener: (err: Error) => void): this;
      close(): void;
    }
  }

  function pcsclite(): pcsclite.PCSCLite;
  export = pcsclite;
}

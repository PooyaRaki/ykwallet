/** Status reported by a PC/SC reader. */
export interface PcscReaderStatus {
  /** SCARD_STATE_* bit flags. */
  readonly state: number;
}

/** A PC/SC card reader, as the PC/SC worker adapter (`src/device/pcsc/`) exposes it. */
export interface PcscReader {
  /** Reader name, e.g. `Yubico YubiKey OTP+FIDO+CCID 00 00`. */
  readonly name: string;
  readonly SCARD_SHARE_EXCLUSIVE: number;
  readonly SCARD_STATE_PRESENT: number;
  readonly SCARD_RESET_CARD: number;
  readonly connect: (
    options: { share_mode: number },
    callback: (error: Error | null, protocol: number) => void,
  ) => void;
  readonly disconnect: (disposition: number, callback: (error: Error | null) => void) => void;
  readonly transmit: (
    data: Buffer,
    responseLength: number,
    protocol: number,
    callback: (error: Error | null, data: Buffer) => void,
  ) => void;
  /** Stops watching the reader's status; until then its watcher keeps the process alive. */
  readonly close: () => void;
  readonly on: {
    (event: 'status', listener: (status: PcscReaderStatus) => void): unknown;
    (event: 'error', listener: (error: Error) => void): unknown;
    (event: 'end', listener: () => void): unknown;
  };
  readonly removeListener: {
    (event: 'status', listener: (status: PcscReaderStatus) => void): unknown;
    (event: 'end', listener: () => void): unknown;
  };
}

/** A PC/SC context, as the PC/SC worker adapter (`src/device/pcsc/`) exposes it. */
export interface PcscContext {
  readonly on: {
    (event: 'reader', listener: (reader: PcscReader) => void): unknown;
    (event: 'error', listener: (error: Error) => void): unknown;
  };
  readonly removeListener: (event: 'reader', listener: (reader: PcscReader) => void) => unknown;
  /** The readers announced and not unplugged since, by name; each one watches its status until closed. */
  readonly readers: Readonly<Record<string, PcscReader>>;
  /** Stops watching for readers; the readers keep watching their status until each is closed. */
  readonly close: () => void;
}

/** Creates a PC/SC context (the real one is `createFfiPcscContext`; tests inject fakes). */
export type PcscFactory = () => PcscContext;

/** The PC/SC module: how the rest of the app reaches the smart card readers. */
export interface PcscModule {
  /** Creates a PC/SC context; each one runs its own worker until closed. */
  readonly createContext: PcscFactory;
}

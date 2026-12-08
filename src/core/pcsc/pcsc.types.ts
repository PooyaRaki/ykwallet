/** An operating system with a PC/SC library this tool can load. */
export type PcscPlatform = 'linux' | 'darwin' | 'win32';

/** An integer type `node:ffi` passes by value. */
export type FfiIntegerType = 'int32' | 'uint32' | 'int64' | 'uint64';

/** A PC/SC function this tool calls. */
export type PcscFunction =
  | 'establishContext'
  | 'releaseContext'
  | 'listReaders'
  | 'getStatusChange'
  | 'connect'
  | 'transmit'
  | 'disconnect';

/** Where the fields of one `SCARD_READERSTATE` sit, in bytes from its start. */
export interface ReaderStateLayout {
  /** Size of one entry, padding included. */
  readonly size: number;
  /** `dwCurrentState`. */
  readonly currentStateOffset: number;
  /** `dwEventState`. */
  readonly eventStateOffset: number;
  /** `cbAtr`. */
  readonly atrLengthOffset: number;
  /** `rgbAtr`. */
  readonly atrOffset: number;
  /** Bytes in `rgbAtr`. */
  readonly atrCapacity: number;
}

/** How one platform's PC/SC library lays out its types (64-bit builds only). */
export interface PcscAbi {
  readonly platform: PcscPlatform;
  /** What `dlopen` loads. */
  readonly libraryPath: string;
  /** `DWORD`. */
  readonly dwordType: FfiIntegerType;
  /** `SCARDCONTEXT` and `SCARDHANDLE`. */
  readonly handleType: FfiIntegerType;
  /** `LONG`, the return type of every function. */
  readonly longType: FfiIntegerType;
  readonly readerState: ReaderStateLayout;
  /** The exported name of each function (the ANSI `A` variants on Windows). */
  readonly functionNames: Readonly<Record<PcscFunction, string>>;
}

/** One reader in a `SCardGetStatusChange` call. */
export interface ReaderStateEntry {
  /** Address of the NUL-terminated reader name; the caller keeps that memory alive during the call. */
  readonly namePointer: bigint;
  /** The state the caller last saw (`dwCurrentState`). */
  readonly currentState: number;
}

/** The outcome of a PC/SC call: its value, or the failing status code (unsigned 32-bit). */
export type PcscResult<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly code: number };

/** A reader to ask about, with the state the caller last saw. */
export interface ReaderStateQuery {
  readonly name: string;
  /** The full `dwEventState` last reported, or `SCARD_STATE_UNAWARE`. */
  readonly currentState: number;
}

/** A reader whose state changed. */
export interface ReaderStateUpdate {
  readonly name: string;
  /** The full `dwEventState`: state flags in the low 16 bits, an event counter above. */
  readonly eventState: number;
}

/** A card connection. */
export interface ConnectedCard {
  readonly handle: bigint;
  /** The negotiated protocol, `SCARD_PROTOCOL_T0` or `SCARD_PROTOCOL_T1`. */
  readonly protocol: number;
}

/**
 * The PC/SC calls this tool makes, already decoded from the platform's ABI. Every call blocks until the library
 * returns, so only the PC/SC worker calls them.
 */
export interface PcscNative {
  /** Opens a context on the system's readers. */
  readonly establishContext: () => PcscResult<bigint>;
  /** Releases a context; returns the status code. */
  readonly releaseContext: (context: bigint) => number;
  /** Lists the readers; no reader plugged in gives an empty list, not an error. */
  readonly listReaders: (context: bigint) => PcscResult<string[]>;
  /**
   * Reports, without waiting, the readers whose state differs from the one given, and every reader queried as
   * `SCARD_STATE_UNAWARE`; no change gives an empty list.
   */
  readonly getStatusChange: (context: bigint, readers: readonly ReaderStateQuery[]) => PcscResult<ReaderStateUpdate[]>;
  /** Connects to the card in a reader, offering T=0 and T=1. */
  readonly connect: (context: bigint, reader: string, shareMode: number) => PcscResult<ConnectedCard>;
  /** Sends one APDU and returns the response, at most `responseLength` bytes; zeroes its copy of the command. */
  readonly transmit: (card: ConnectedCard, command: Uint8Array, responseLength: number) => PcscResult<Uint8Array>;
  /** Disconnects from a card; returns the status code. */
  readonly disconnect: (handle: bigint, disposition: number) => number;
}

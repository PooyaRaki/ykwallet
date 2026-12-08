import type { ArgumentType } from 'node:ffi';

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

/** A value passed to a native function: an integer, a C string, or a buffer whose address is passed. */
export type FfiArgument = number | bigint | string | Buffer;

/** A native function as `node:ffi` wraps it; it returns the C `LONG` status code. */
export type FfiFunction = (...args: FfiArgument[]) => number | bigint;

/** The C signature of a PC/SC function. */
export interface FfiSignature {
  readonly arguments: readonly ArgumentType[];
  readonly return: FfiIntegerType;
}

/** The parts of a loaded `node:ffi` library the binding uses. */
export interface FfiLibrary {
  /** Wraps an exported function. */
  readonly getFunction: (name: string, signature: FfiSignature) => FfiFunction;
  /** Gives the address of an exported variable. */
  readonly getSymbol: (name: string) => bigint;
}

/** A loaded PC/SC library, with what it takes to call it. */
export interface PcscBinding {
  /** The platform's layout. */
  readonly abi: PcscAbi;
  /** The loaded library. */
  readonly lib: FfiLibrary;
  /** Gives the address of a buffer; the buffer must stay referenced while the address is in use. */
  readonly getRawPointer: (source: Buffer) => bigint;
}

/** Status reported by a PC/SC reader. */
export interface PcscReaderStatus {
  /** SCARD_STATE_* bit flags. */
  readonly state: number;
}

/** A PC/SC card reader, as the PC/SC worker adapter exposes it. */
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

/** A PC/SC context, as the PC/SC worker adapter exposes it. */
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

/** A request from the main thread to the PC/SC worker. Each one with an `id` gets exactly one reply with that id. */
export type PcscRequest =
  /** Connect to the card in a reader. */
  | { readonly type: 'connect'; readonly id: number; readonly reader: string; readonly shareMode: number }
  /** Send one APDU; `command` is transferred, never cloned, because it can hold a PIN. */
  | {
      readonly type: 'transmit';
      readonly id: number;
      readonly reader: string;
      readonly command: ArrayBuffer;
      readonly responseLength: number;
    }
  /** Disconnect from the card in a reader. */
  | { readonly type: 'disconnect'; readonly id: number; readonly reader: string; readonly disposition: number }
  /** Stop reporting the status of a reader (`reader.close()`). */
  | { readonly type: 'unwatch'; readonly reader: string }
  /** Release every handle and the context, then exit. */
  | { readonly type: 'shutdown' };

/** A message from the PC/SC worker: an event, or the reply to a request. */
export type PcscWorkerMessage =
  /** A reader was found. */
  | { readonly type: 'reader'; readonly name: string }
  /** A reader's state changed; `state` holds the `SCARD_STATE_*` flags. */
  | { readonly type: 'status'; readonly reader: string; readonly state: number }
  /** A reader was unplugged. */
  | { readonly type: 'end'; readonly reader: string }
  /** A PC/SC error: of one reader, or of the context when `reader` is missing. */
  | { readonly type: 'error'; readonly reader?: string | undefined; readonly message: string }
  /** The reply to `connect`. */
  | { readonly type: 'connected'; readonly id: number; readonly protocol: number }
  /** The reply to `transmit`. */
  | { readonly type: 'transmitted'; readonly id: number; readonly response: ArrayBuffer }
  /** The reply to `disconnect`. */
  | { readonly type: 'disconnected'; readonly id: number }
  /** The reply to a request that failed. */
  | { readonly type: 'failed'; readonly id: number; readonly message: string };

/** The main thread's view of the PC/SC worker. */
export interface PcscWorkerPort {
  /** Sends a request, moving the listed buffers instead of copying them, and wakes the worker at once. */
  readonly post: (request: PcscRequest, transfer: readonly ArrayBuffer[]) => void;
  /** Receives every message the worker posts; the listener validates it. */
  readonly onMessage: (listener: (message: unknown) => void) => void;
  /** Learns that the worker crashed. */
  readonly onError: (listener: (error: Error) => void) => void;
  /** Lets the process exit while the worker finishes its shutdown. */
  readonly unref: () => void;
}

/** The parts of a `node:worker_threads` `Worker` the port uses. */
export interface WorkerHandle {
  readonly postMessage: (message: PcscRequest, transfer: readonly ArrayBuffer[]) => void;
  readonly on: {
    (event: 'message', listener: (message: unknown) => void): unknown;
    (event: 'error', listener: (error: Error) => void): unknown;
  };
  readonly unref: () => void;
}

/** The worker's view of the main thread. */
export interface WorkerChannel {
  /** Takes the next queued request without waiting, or `undefined` when there is none. */
  readonly receive: () => unknown;
  /** Posts an event or reply, moving the listed buffers instead of copying them. */
  readonly send: (message: PcscWorkerMessage, transfer: readonly ArrayBuffer[]) => void;
  /** Sleeps up to `ms` milliseconds, or less when a request arrives. */
  readonly sleep: (ms: number) => void;
}

/** A reply to a request with an id. */
export type PcscReply = Extract<PcscWorkerMessage, { readonly id: number }>;

/** How a reader reaches the worker through its context. */
export interface ReaderLink {
  /** Sends a request built with a fresh id; `onReply` gets its reply. */
  readonly request: (
    build: (id: number) => PcscRequest,
    transfer: readonly ArrayBuffer[],
    onReply: (reply: PcscReply) => void,
  ) => void;
  /** Tells the worker to stop reporting the reader's status, and the context that the reader is closed. */
  readonly unwatch: (reader: string) => void;
}

/** What the engine knows about one reader. */
export interface KnownReader {
  /** The full `dwEventState` last reported, passed back as the next `dwCurrentState`. */
  state: number;
  /** False once the main thread closed the reader: its status is no longer reported. */
  watched: boolean;
}

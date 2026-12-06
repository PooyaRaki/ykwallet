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

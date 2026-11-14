import type { Transmit } from '../types/apdu.types.ts';
import { toPrintable } from '../utils/printable.ts';
import type {
  PcscReader,
  PcscContext,
  PcscFactory,
  ReaderTiming,
  ReaderProbeResult,
  SessionGuard,
  PcscReaderStatus,
  YubiKeyConnection,
} from '../types/yubikey.types.ts';
import { MAX_RESPONSE_LENGTH, NOT_FOUND_MESSAGE, READER_NAME_PATTERN } from './yubikey.constants.ts';

/** What to wait for. */
interface ReaderWait {
  /** Which readers count. */
  readonly accept: (reader: PcscReader) => boolean;
  /** Timeout and settle delay. */
  readonly timing: ReaderTiming;
  /** Error message on timeout. */
  readonly notFoundMessage: string;
}

/** How to open a signing session. */
interface SessionOptions {
  /** Creates the PC/SC context. */
  readonly createContext: PcscFactory;
  /** Reader chosen during discovery. */
  readonly readerName: string;
  /** Reader wait timings. */
  readonly timing: ReaderTiming;
  /** Installed for the lifetime of the session (signal handlers). */
  readonly guard: SessionGuard;
}

/**
 * Checks whether a PC/SC reader belongs to a YubiKey.
 *
 * @param reader - Reader to check.
 * @returns True if the reader name looks like a YubiKey.
 */
function isYubiKeyReader(reader: PcscReader): boolean {
  return READER_NAME_PATTERN.test(reader.name);
}

/**
 * Turns a failure into a one-line, printable reason (PC/SC and card errors are untrusted text).
 *
 * @param error - What was thrown.
 * @returns The first line of its message, with unprintable characters escaped.
 */
function describeFailure(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  return toPrintable(message.split('\n', 1)[0] ?? message);
}

/** Error listener for readers this tool does not use: an `error` event without a listener would crash the process. */
function ignoreError(): void {
  // Intentionally empty: the reader is not used, so its errors do not matter.
}

/** What to do on the events of a watched reader. */
interface ReaderEvents {
  /** A status change. */
  readonly onStatus: (reader: PcscReader, status: PcscReaderStatus) => void;
  /** The reader was unplugged. */
  readonly onEnd: (reader: PcscReader) => unknown;
  /** A PC/SC error on the reader. */
  readonly onError: (error: Error) => void;
}

/**
 * Starts watching a reader's `status`, `end` and `error` events.
 *
 * @param reader - Reader to watch.
 * @param events - What to do on each event.
 * @returns Removes the `status` and `end` listeners; the `error` listener stays, so a late error cannot crash.
 */
function watchReader(reader: PcscReader, events: ReaderEvents): () => void {
  /**
   * Forwards a status change.
   *
   * @param status - New status.
   */
  function statusListener(status: PcscReaderStatus): void {
    events.onStatus(reader, status);
  }
  /** Forwards an unplug. */
  function endListener(): void {
    events.onEnd(reader);
  }
  reader.on('error', events.onError);
  reader.on('status', statusListener);
  reader.on('end', endListener);
  return () => {
    reader.removeListener('status', statusListener);
    reader.removeListener('end', endListener);
  };
}

/**
 * Waits for the first accepted reader with a card, then `settleMs` more to collect others. Readers whose card is
 * removed or that are unplugged before then are dropped. The `reader`, `status` and `end` listeners are removed once
 * done; `error` listeners stay attached but are ignored after that, so a late PC/SC error cannot crash the process.
 * Every announced reader gets an `error` listener, including the ones not accepted (where errors are ignored).
 *
 * @param pcsc - PC/SC context.
 * @param wait - Which readers, timings and timeout message.
 * @returns The readers with a card present, sorted by name.
 * @throws On a PC/SC error while waiting, or when the timeout expires.
 */
function waitForReaders(pcsc: PcscContext, wait: ReaderWait): Promise<PcscReader[]> {
  const present = new Map<string, PcscReader>();
  const cleanups: (() => void)[] = [];
  let finished = false;
  return new Promise<PcscReader[]>((resolve, reject) => {
    let settleTimer: ReturnType<typeof setTimeout> | undefined;
    const timeoutTimer = setTimeout(() => finish(new Error(wait.notFoundMessage)), wait.timing.timeoutMs);

    /**
     * Ends the wait once, removing listeners and timers.
     *
     * @param error - Failure, or undefined to resolve with the present readers.
     */
    function finish(error?: Error): void {
      if (finished) {
        return;
      }
      finished = true;
      clearTimeout(timeoutTimer);
      clearTimeout(settleTimer);
      for (const cleanup of cleanups) {
        cleanup();
      }
      if (error === undefined) {
        resolve([...present.values()].sort((left, right) => left.name.localeCompare(right.name)));
      } else {
        reject(error);
      }
    }

    /**
     * Records whether a reader holds a card and starts the settle delay at the first one.
     *
     * @param reader - Reader.
     * @param status - Its new status.
     */
    function onStatus(reader: PcscReader, status: PcscReaderStatus): void {
      if ((status.state & reader.SCARD_STATE_PRESENT) === 0) {
        present.delete(reader.name);
        return;
      }
      present.set(reader.name, reader);
      if (settleTimer === undefined) {
        clearTimeout(timeoutTimer);
        settleTimer = setTimeout(() => finish(), wait.timing.settleMs);
      }
    }

    /**
     * Starts watching an accepted reader; any other reader only gets an `error` listener that ignores its errors.
     *
     * @param reader - Newly announced reader.
     */
    function onReader(reader: PcscReader): void {
      if (!wait.accept(reader)) {
        reader.on('error', ignoreError);
        return;
      }
      cleanups.push(watchReader(reader, { onStatus, onEnd: (gone) => present.delete(gone.name), onError: finish }));
    }

    pcsc.on('error', (error) => finish(error));
    pcsc.on('reader', onReader);
    cleanups.push(() => pcsc.removeListener('reader', onReader));
  });
}

/**
 * Connects to the card in a reader with exclusive access.
 *
 * @param reader - Reader holding the card.
 * @returns The negotiated transmission protocol.
 */
function connectExclusive(reader: PcscReader): Promise<number> {
  return new Promise((resolve, reject) => {
    // biome-ignore lint/style/useNamingConvention: option name is defined by @pokusew/pcsclite.
    reader.connect({ share_mode: reader.SCARD_SHARE_EXCLUSIVE }, (error, protocol) => {
      if (error) {
        reject(error);
      } else {
        resolve(protocol);
      }
    });
  });
}

/**
 * Disconnects from the card, resetting it so any PIN verification is dropped.
 *
 * @param reader - Connected reader.
 * @returns A promise that settles once the disconnect completed.
 */
function disconnectWithReset(reader: PcscReader): Promise<void> {
  return new Promise((resolve, reject) => {
    reader.disconnect(reader.SCARD_RESET_CARD, (error) => {
      if (error) {
        reject(error);
      } else {
        resolve();
      }
    });
  });
}

/**
 * Creates a promise-based transmit function for a connected card.
 *
 * @param reader - Connected reader.
 * @param protocol - Protocol negotiated on connect.
 * @returns A function that sends an APDU and resolves with the raw response.
 */
function createTransmit(reader: PcscReader, protocol: number): Transmit {
  return (apdu) =>
    new Promise((resolve, reject) => {
      reader.transmit(apdu, MAX_RESPONSE_LENGTH, protocol, (error, response) => {
        if (error) {
          reject(error);
        } else {
          resolve(response);
        }
      });
    });
}

/**
 * Connects exclusively to one reader, runs the probe and disconnects with a reset, whatever happens.
 *
 * @param reader - Reader to probe.
 * @param probe - Read-only work to do on the card.
 * @returns The probe result, or why the reader is unavailable.
 */
async function probeReader<T>(
  reader: PcscReader,
  probe: (transmit: Transmit) => Promise<T>,
): Promise<ReaderProbeResult<T>> {
  const readerName = reader.name;
  try {
    const protocol = await connectExclusive(reader);
    let value: T;
    try {
      value = await probe(createTransmit(reader, protocol));
    } finally {
      await disconnectWithReset(reader);
    }
    return { readerName, available: true, value };
  } catch (error) {
    return { readerName, available: false, reason: describeFailure(error) };
  }
}

/**
 * Finds every YubiKey reader with a card and runs a read-only probe on each, one at a time, each in its own
 * exclusive connection that ends with SCARD_RESET_CARD. Readers that cannot be used are reported, not fatal.
 *
 * @param createContext - Creates the PC/SC context.
 * @param probe - Read-only work to do on each card.
 * @param timing - How long to wait for the first YubiKey, and then for the others.
 * @returns One result per reader, sorted by reader name.
 * @throws If no YubiKey with a card shows up in time, or PC/SC fails while waiting.
 */
export async function probeYubiKeyReaders<T>(
  createContext: PcscFactory,
  probe: (transmit: Transmit) => Promise<T>,
  timing: ReaderTiming,
): Promise<ReaderProbeResult<T>[]> {
  const pcsc = createContext();
  try {
    const readers = await waitForReaders(pcsc, {
      accept: isYubiKeyReader,
      timing,
      notFoundMessage: NOT_FOUND_MESSAGE,
    });
    const results: ReaderProbeResult<T>[] = [];
    for (const reader of readers) {
      // biome-ignore lint/performance/noAwaitInLoops: cards are probed one at a time on purpose.
      results.push(await probeReader(reader, probe));
    }
    return results;
  } finally {
    pcsc.close();
  }
}

/**
 * Opens one exclusive session to the card in the named reader, for the whole signing flow.
 *
 * @param createContext - Creates the PC/SC context.
 * @param readerName - Reader chosen during discovery.
 * @param timing - How long to wait for the reader (the settle delay is not used).
 * @returns The connection; the caller must await `close()` in `finally`.
 * @throws If the reader does not show up with a card in time, or the connection fails.
 */
export async function openYubiKeySession(
  createContext: PcscFactory,
  readerName: string,
  timing: ReaderTiming,
): Promise<YubiKeyConnection> {
  const goneMessage = `The YubiKey in reader "${readerName}" is no longer connected`;
  const pcsc = createContext();
  try {
    const [reader] = await waitForReaders(pcsc, {
      accept: (candidate) => candidate.name === readerName,
      timing: { timeoutMs: timing.timeoutMs, settleMs: 0 },
      notFoundMessage: goneMessage,
    });
    if (reader === undefined) {
      throw new Error(goneMessage);
    }
    const protocol = await connectExclusive(reader);
    let closing: Promise<void> | undefined;
    return {
      readerName,
      transmit: createTransmit(reader, protocol),
      close: (): Promise<void> => {
        closing ??= disconnectWithReset(reader).finally(() => pcsc.close());
        return closing;
      },
    };
  } catch (error) {
    pcsc.close();
    throw error;
  }
}

/**
 * Runs `work` in one exclusive session to the named reader and always closes it (disconnect with reset, release
 * the context). The guard is installed as soon as the session is open and released after it is closed. If `work`
 * fails, its error is reported even if closing fails too; if only closing fails, that error is thrown.
 *
 * @param session - PC/SC factory, chosen reader, timings and the guard installed for the session's lifetime.
 * @param work - What to do with the open connection.
 * @returns What `work` returned.
 * @throws If opening, `work` or closing fails.
 */
export async function withYubiKeySession<T>(
  session: SessionOptions,
  work: (connection: YubiKeyConnection) => Promise<T>,
): Promise<T> {
  const connection = await openYubiKeySession(session.createContext, session.readerName, session.timing);
  const release = session.guard(connection.close);
  try {
    let result: T;
    try {
      result = await work(connection);
    } catch (error) {
      await connection.close().catch(() => undefined);
      throw error;
    }
    await connection.close();
    return result;
  } finally {
    release();
  }
}

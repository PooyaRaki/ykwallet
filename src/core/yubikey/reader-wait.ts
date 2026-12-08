import type { ReaderWait, ReaderEvents } from '#src/core/yubikey/yubikey.types.ts';
import type { PcscReader, PcscContext, PcscReaderStatus } from '#src/core/pcsc/pcsc-context.types.ts';

/** Error listener for readers this tool does not use: an `error` event without a listener would crash the process. */
function ignoreError(): void {
  // Intentionally empty: the reader is not used, so its errors do not matter.
}

/**
 * Starts watching a reader's `status`, `end` and `error` events.
 *
 * @param {PcscReader} reader - The reader to watch.
 * @param {ReaderEvents} events - Callbacks for status changes, unplugging and errors.
 *
 * @returns {() => void} Removes the `status` and `end` listeners; the `error` listener stays, so a late error cannot crash.
 */
function watchReader(reader: PcscReader, events: ReaderEvents): () => void {
  /**
   * Forwards a status change.
   *
   * @param {PcscReaderStatus} status - The reader's new status.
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
 * @param {PcscContext} pcsc - The PC/SC context that announces readers.
 * @param {ReaderWait} wait - Which readers to accept, the timing, and the message for a timeout.
 *
 * @returns {Promise<PcscReader[]>} The readers with a card present, sorted by name.
 * @throws {Error} On a PC/SC error while waiting, or when the timeout expires.
 */
export function waitForReaders(pcsc: PcscContext, wait: ReaderWait): Promise<PcscReader[]> {
  const present = new Map<string, PcscReader>();
  const cleanups: (() => void)[] = [];
  let finished = false;
  return new Promise<PcscReader[]>((resolve, reject) => {
    let settleTimer: ReturnType<typeof setTimeout> | undefined;
    const timeoutTimer = setTimeout(() => finish(new Error(wait.notFoundMessage)), wait.timing.timeoutMs);

    /**
     * Ends the wait once, removing listeners and timers.
     *
     * @param {Error} [error] - Failure, or undefined to resolve with the present readers.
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
     * @param {PcscReader} reader - The reader whose status changed.
     * @param {PcscReaderStatus} status - Its new status.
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
     * @param {PcscReader} reader - The reader PC/SC just announced.
     */
    function onReader(reader: PcscReader): void {
      if (!wait.accept(reader)) {
        reader.on('error', ignoreError);
        return;
      }
      cleanups.push(
        watchReader(reader, { onStatus, onEnd: (gone: PcscReader) => present.delete(gone.name), onError: finish }),
      );
    }

    pcsc.on('error', (error) => finish(error));
    pcsc.on('reader', onReader);
    cleanups.push(() => pcsc.removeListener('reader', onReader));
  });
}

import type { ReaderWait } from '#src/core/yubikey/yubikey.types.ts';
import type { PcscReader, PcscContext } from '#src/core/pcsc/pcsc.types.ts';

/** Error listener for readers this tool does not use: an `error` event without a listener would crash the process. */
function ignoreError(): void {
  // Intentionally empty: the reader is not used, so its errors do not matter.
}

/**
 * Listens to a PC/SC context for its errors and for the readers it announces.
 *
 * @param {PcscContext} pcsc - The PC/SC context.
 * @param {(error: Error) => void} onError - Called on a PC/SC error.
 * @param {(reader: PcscReader) => void} onReader - Called for each reader announced.
 *
 * @returns {() => void} Removes the reader listener; the error listener stays, so a late error is still handled.
 */
function listenToContext(
  pcsc: PcscContext,
  onError: (error: Error) => void,
  onReader: (reader: PcscReader) => void,
): () => void {
  pcsc.on('error', onError);
  pcsc.on('reader', onReader);
  return (): void => {
    pcsc.removeListener('reader', onReader);
  };
}

/**
 * Waits until an accepted reader holds a card and every accepted reader announced so far has reported whether it does.
 * PC/SC announces all the readers it lists before their first status, so every YubiKey it lists by then is found
 * without a delay; one it lists later is not. Readers whose card is removed or that are unplugged meanwhile are
 * dropped. The `reader`, `status` and `end` listeners are removed once done; `error` listeners stay attached but are
 * ignored after that, so a late PC/SC error cannot crash the process.
 * Every announced reader gets an `error` listener, including the ones not accepted (where errors are ignored).
 *
 * @param {PcscContext} pcsc - The PC/SC context that announces readers.
 * @param {ReaderWait} wait - Which readers to accept, the timing, and the message for a timeout without a card.
 *
 * @returns {Promise<PcscReader[]>} The readers with a card present, sorted by name.
 * @throws {Error} On a PC/SC error while waiting, or when the timeout expires without a card.
 */
export function waitForReaders(pcsc: PcscContext, wait: ReaderWait): Promise<PcscReader[]> {
  const { promise, resolve, reject } = Promise.withResolvers<PcscReader[]>();
  const present = new Map<string, PcscReader>();
  /** Names of the accepted readers that have not reported a status yet. */
  const unreported = new Set<string>();
  let isFinished = false;
  const timeoutTimer = setTimeout(
    () => finish(present.size === 0 ? new Error(wait.notFoundMessage) : undefined),
    wait.timing.timeoutMs,
  );
  const cleanups: (() => void)[] = [listenToContext(pcsc, finish, onReader)];

  /**
   * Ends the wait once, removing listeners and timers.
   *
   * @param {Error} [error] - Failure, or undefined to resolve with the present readers.
   */
  function finish(error?: Error): void {
    if (isFinished) {
      return;
    }
    isFinished = true;
    clearTimeout(timeoutTimer);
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
   * Notes that a reader has nothing more to report, and ends the wait if a card is present and no other reader is
   * still to report.
   *
   * @param {string} name - The reader that reported its status or was unplugged.
   */
  function markReported(name: string): void {
    unreported.delete(name);
    if (present.size > 0 && unreported.size === 0) {
      finish();
    }
  }

  /**
   * Starts watching an accepted reader: whether it holds a card, and whether it is unplugged. Any other reader only
   * gets an `error` listener that ignores its errors.
   *
   * @param {PcscReader} reader - The reader PC/SC just announced.
   */
  function onReader(reader: PcscReader): void {
    if (!wait.accept(reader)) {
      reader.on('error', ignoreError);
      return;
    }
    /**
     * Records whether the reader holds a card.
     *
     * @param {boolean} isCardPresent - Whether a card is in the reader now.
     */
    function onStatus(isCardPresent: boolean): void {
      if (isCardPresent) {
        present.set(reader.name, reader);
      } else {
        present.delete(reader.name);
      }
      markReported(reader.name);
    }
    /** Drops the unplugged reader. */
    function onEnd(): void {
      present.delete(reader.name);
      markReported(reader.name);
    }
    unreported.add(reader.name);
    reader.on('error', finish);
    reader.on('status', onStatus);
    reader.on('end', onEnd);
    cleanups.push(() => {
      reader.removeListener('status', onStatus);
      reader.removeListener('end', onEnd);
    });
  }

  return promise;
}

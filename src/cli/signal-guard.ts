import type { ProcessSignals, SignalHandlers } from '#src/types/cli.types.ts';
import { SIGNAL_CLOSE_TIMEOUT_MS, EXIT_CODE_BY_SIGNAL } from '#src/cli/cli.constants.ts';

/**
 * Waits for `close` to settle, or for the timeout, whichever comes first. Never rejects.
 *
 * @param {() => Promise<void>} close - Resets the card and releases PC/SC.
 * @param {number} timeoutMs - The longest wait, in milliseconds.
 */
async function closeWithin(close: () => Promise<void>, timeoutMs: number): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, timeoutMs);
  });
  try {
    await Promise.race([close().catch(() => undefined), timeout]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Installs the command's SIGINT, SIGTERM and SIGHUP handlers, once, for the whole command. A signal exits with 130,
 * 143 or 129, calling `beforeExit` first (to restore the terminal).
 *
 * While a card session is open (see {@link SignalHandlers.guardSession}), the first signal resets the card and
 * releases PC/SC before exiting, waiting at most `timeoutMs`; a second signal while that runs exits at once.
 *
 * @param {ProcessSignals} signals - The process signal API (faked in tests).
 * @param {() => void} beforeExit - Runs right before exiting, e.g. to restore the terminal.
 * @param {number} [timeoutMs] - The longest wait for the session to close, in milliseconds.
 *
 * @returns {SignalHandlers} Handles to guard a card session and to remove the handlers.
 */
export function installSignalHandlers(
  signals: ProcessSignals,
  beforeExit: () => void,
  timeoutMs = SIGNAL_CLOSE_TIMEOUT_MS,
): SignalHandlers {
  let closeSession: (() => Promise<void>) | undefined;
  let closing = false;

  /**
   * Restores the terminal, then exits.
   *
   * @param {number} code - The process exit code.
   */
  function exit(code: number): void {
    beforeExit();
    signals.exit(code);
  }

  const handlers = [...EXIT_CODE_BY_SIGNAL].map(([signal, code]) => {
    /** Exits at once, or first closes the open card session (once). */
    function onSignal(): void {
      if (closeSession === undefined || closing) {
        exit(code);
        return;
      }
      closing = true;
      closeWithin(closeSession, timeoutMs).then(() => exit(code));
    }
    signals.on(signal, onSignal);
    return [signal, onSignal] as const;
  });

  return {
    guardSession: (close) => {
      closeSession = close;
      return () => {
        closeSession = undefined;
      };
    },
    remove: () => {
      for (const [signal, onSignal] of handlers) {
        signals.removeListener(signal, onSignal);
      }
    },
  };
}

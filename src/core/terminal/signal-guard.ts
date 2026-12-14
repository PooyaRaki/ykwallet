import { neverSettles } from '#src/shared/async/never-settles.ts';
import type { ProcessSignals, SignalHandlers } from '#src/core/terminal/terminal.types.ts';
import { EXIT_CODE_BY_SIGNAL, SIGNAL_CLOSE_TIMEOUT_MS } from '#src/core/terminal/terminal.constants.ts';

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
 * {@link SignalHandlers.deferWhile} holds the first signal back until a critical write settles, then handles it.
 *
 * @param {ProcessSignals} signals - The process signal API (faked in tests).
 * @param {() => void} beforeExit - Runs right before exiting, e.g. to restore the terminal; if it throws, the exit still
 * happens.
 * @param {number} [timeoutMs] - The longest wait for the session to close, in milliseconds.
 *
 * @returns {SignalHandlers} Handles to guard a card session and to remove the handlers.
 */
export function installSignalHandlers(
  signals: ProcessSignals,
  beforeExit: () => void,
  timeoutMs: number = SIGNAL_CLOSE_TIMEOUT_MS,
): SignalHandlers {
  let closeSession: (() => Promise<void>) | undefined;
  let isClosing = false;
  let isDeferring = false;
  let pendingCode: number | undefined;

  /**
   * Restores the terminal, then exits, even if the restore throws: on SIGHUP the terminal may be gone already.
   *
   * @param {number} code - The process exit code.
   */
  function exit(code: number): void {
    try {
      beforeExit();
    } catch {
      // Nothing to restore any more; exiting with the signal's code matters more.
    }
    signals.exit(code);
  }

  /**
   * Exits at once, or first closes the open card session (once).
   *
   * @param {number} code - The exit code of the signal being handled.
   */
  function handleSignal(code: number): void {
    if (closeSession === undefined || isClosing) {
      exit(code);
      return;
    }
    isClosing = true;
    closeWithin(closeSession, timeoutMs).then(
      () => exit(code),
      () => exit(code),
    );
  }

  const handlers = [...EXIT_CODE_BY_SIGNAL].map(([signal, code]) => {
    /** Handles the signal now, or remembers it (first one wins) while a critical write is isDeferring signals. */
    function onSignal(): void {
      if (!isDeferring) {
        handleSignal(code);
      } else if (pendingCode === undefined) {
        pendingCode = code;
      }
    }
    signals.on(signal, onSignal);
    return [signal, onSignal] as const;
  });

  return {
    guardSession: (close: () => Promise<void>) => {
      closeSession = close;
      return () => {
        closeSession = undefined;
      };
    },
    /**
     * Runs `work` with signals held back (see {@link SignalHandlers.deferWhile}). Not re-entrant: the inner call's end
     * would stop the deferral of the outer one. A signal pending when `work` fails exits with that signal's code, so
     * the caller never sees the error (setup cannot show `KEY_ABANDONED_MESSAGE` then).
     *
     * @param {() => Promise<T>} work - The critical write.
     *
     * @returns {Promise<T>} What `work` returned; never settles when a signal is pending.
     * @throws {unknown} What `work` threw, when no signal is pending.
     */
    deferWhile: async <T>(work: () => Promise<T>): Promise<T> => {
      isDeferring = true;
      try {
        return await work();
      } finally {
        isDeferring = false;
        if (pendingCode !== undefined) {
          handleSignal(pendingCode);
          pendingCode = undefined;
          // The process is exiting: never hand the result (or the error) back to the caller.
          await neverSettles<never>();
        }
      }
    },
    remove: (): void => {
      for (const [signal, onSignal] of handlers) {
        signals.removeListener(signal, onSignal);
      }
    },
  };
}

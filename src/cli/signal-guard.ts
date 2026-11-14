import type { SessionGuard } from '../types/yubikey.types.ts';
import { EXIT_CODE, SIGNAL_CLOSE_TIMEOUT_MS } from './cli.constants.ts';
import type { ProcessSignals, TerminationSignal } from '../types/cli.types.ts';

/** Exit code per handled signal (128 + signal number). */
const EXIT_CODE_BY_SIGNAL: ReadonlyMap<TerminationSignal, number> = new Map([
  ['SIGINT', EXIT_CODE.CANCELLED],
  ['SIGTERM', EXIT_CODE.TERMINATED],
  ['SIGHUP', EXIT_CODE.HANGUP],
]);

/**
 * Waits for `close` to settle, or for the timeout, whichever comes first. Never rejects.
 *
 * @param close - Closes the session.
 * @param timeoutMs - Upper bound on the wait.
 * @returns A promise that resolves when the wait is over.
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
 * Builds a session guard that handles SIGINT, SIGTERM and SIGHUP while a card session is open: the first signal resets
 * the card and releases PC/SC (bounded by `timeoutMs`), then exits with 130 (SIGINT), 143 (SIGTERM) or 129 (SIGHUP);
 * a second signal while closing exits at once.
 *
 * @param signals - The process signal API.
 * @param timeoutMs - How long to wait for the reset before exiting anyway.
 * @returns The guard; calling it installs the handlers and returns their remover.
 */
export function createSignalGuard(
  signals: Pick<ProcessSignals, 'on' | 'removeListener' | 'exit'>,
  timeoutMs = SIGNAL_CLOSE_TIMEOUT_MS,
): SessionGuard {
  return (close) => {
    let closing = false;
    const handlers = [...EXIT_CODE_BY_SIGNAL].map(([signal, code]) => {
      /** Closes the session and exits, or exits at once if already closing. */
      function onSignal(): void {
        if (closing) {
          signals.exit(code);
          return;
        }
        closing = true;
        closeWithin(close, timeoutMs).then(() => signals.exit(code));
      }
      signals.on(signal, onSignal);
      return [signal, onSignal] as const;
    });
    return (): void => {
      for (const [signal, handler] of handlers) {
        signals.removeListener(signal, handler);
      }
    };
  };
}

/** A set of SIGINT/SIGTERM/SIGHUP handlers that can be installed and removed. */
export interface SignalHandlers {
  /** Installs the handlers; does nothing if they are already installed. */
  readonly install: () => void;
  /** Removes the handlers; does nothing if they are not installed. */
  readonly remove: () => void;
}

/**
 * Builds handlers that exit with 130 on SIGINT, 143 on SIGTERM and 129 on SIGHUP, for the interactive phase outside a
 * card session
 * (wrap `signals.exit` to restore the terminal first). Not installed until {@link SignalHandlers.install} is called.
 *
 * @param signals - The process signal API.
 * @returns The handlers.
 */
export function createExitOnSignal(signals: Pick<ProcessSignals, 'on' | 'removeListener' | 'exit'>): SignalHandlers {
  const handlers = [...EXIT_CODE_BY_SIGNAL].map(([signal, code]) => [signal, () => signals.exit(code)] as const);
  let installed = false;
  return {
    install: (): void => {
      if (installed) {
        return;
      }
      installed = true;
      for (const [signal, handler] of handlers) {
        signals.on(signal, handler);
      }
    },
    remove: (): void => {
      if (!installed) {
        return;
      }
      installed = false;
      for (const [signal, handler] of handlers) {
        signals.removeListener(signal, handler);
      }
    },
  };
}

/**
 * Wraps a session guard so that exactly one handler set is active at a time: the interactive handlers are removed
 * while the session guard is installed, and installed again once it is released (or if installing it throws).
 *
 * @param interactive - The interactive-phase handlers.
 * @param guard - The card session guard.
 * @returns The wrapped guard.
 */
export function handOverSignals(interactive: SignalHandlers, guard: SessionGuard): SessionGuard {
  return (close) => {
    interactive.remove();
    let release: () => void;
    try {
      release = guard(close);
    } catch (error) {
      interactive.install();
      throw error;
    }
    return (): void => {
      release();
      interactive.install();
    };
  };
}

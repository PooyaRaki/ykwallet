import type { SessionGuard } from '../types/yubikey.types.ts';
import { EXIT_CODE, SIGNAL_CLOSE_TIMEOUT_MS } from './cli.constants.ts';
import type { ProcessSignals, TerminationSignal } from '../types/cli.types.ts';

/** Exit code per handled signal (128 + signal number). */
const EXIT_CODE_BY_SIGNAL: ReadonlyMap<TerminationSignal, number> = new Map([
  ['SIGINT', EXIT_CODE.CANCELLED],
  ['SIGTERM', EXIT_CODE.TERMINATED],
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
 * Builds a session guard that handles SIGINT and SIGTERM while a card session is open: the first signal resets the
 * card and releases PC/SC (bounded by `timeoutMs`), then exits with 130 (SIGINT) or 143 (SIGTERM); a second signal
 * while closing exits at once.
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

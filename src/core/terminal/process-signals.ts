import process from 'node:process';
import type { ProcessSignals, TerminationSignal } from '#src/core/terminal/terminal.types.ts';

/**
 * Adapts the real `process` to {@link ProcessSignals}, the only process API the commands use. Shared by the entry
 * points so the production wiring is written, and tested, once.
 *
 * @returns {ProcessSignals} Handlers bound to the running process; `raise` sends the signal to this process's own pid.
 */
export function createProcessSignals(): ProcessSignals {
  return {
    on: (signal: TerminationSignal, listener: () => void) => process.on(signal, listener),
    removeListener: (signal: TerminationSignal, listener: () => void) => process.removeListener(signal, listener),
    exit: (code: number) => process.exit(code),
    raise: (signal: TerminationSignal) => process.kill(process.pid, signal),
  };
}

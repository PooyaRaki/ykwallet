import { EventEmitter } from 'node:events';
import type { ProcessSignals, TerminationSignal } from '#src/core/terminal/terminal.types.ts';

/** A fake process that records exit codes instead of exiting. */
export class FakeSignals extends EventEmitter implements ProcessSignals {
  /** Exit codes passed to exit, in order. */
  readonly exitCodes: number[] = [];
  /** Signals raised, in order. */
  readonly raised: TerminationSignal[] = [];
  /** Resolves with the first exit code. */
  readonly exited: Promise<number>;
  private readonly resolveExited: (code: number) => void;

  /** Creates a process with no handlers and no exits yet. */
  constructor() {
    super();
    const { promise, resolve } = Promise.withResolvers<number>();
    this.exited = promise;
    this.resolveExited = resolve;
  }

  /**
   * Records an exit.
   *
   * @param {number} code - The exit code.
   */
  exit(code: number): void {
    this.exitCodes.push(code);
    this.resolveExited(code);
  }

  /**
   * Records a raised signal and delivers it to the installed handlers.
   *
   * @param {TerminationSignal} signal - The signal to raise.
   */
  raise(signal: TerminationSignal): void {
    this.raised.push(signal);
    this.emit(signal);
  }

  /**
   * Counts the handlers installed for SIGINT, SIGTERM and SIGHUP.
   *
   * @returns {number} The total number of listeners on those three signals.
   */
  handlerCount(): number {
    return this.listenerCount('SIGINT') + this.listenerCount('SIGTERM') + this.listenerCount('SIGHUP');
  }
}

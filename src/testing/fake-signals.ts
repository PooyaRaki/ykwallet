// Test double for the process signal API. Only imported by tests.
import { EventEmitter } from 'node:events';
import type { ProcessSignals } from '../types/cli.types.ts';

/** A fake process that records exit codes instead of exiting. */
export class FakeSignals extends EventEmitter implements ProcessSignals {
  /** Exit codes passed to exit, in order. */
  readonly exitCodes: number[] = [];
  /** Resolves with the first exit code. */
  readonly exited: Promise<number>;
  private readonly resolveExited: (code: number) => void;

  constructor() {
    super();
    const { promise, resolve } = Promise.withResolvers<number>();
    this.exited = promise;
    this.resolveExited = resolve;
  }

  /**
   * Records an exit.
   *
   * @param code - Exit code.
   */
  exit(code: number): void {
    this.exitCodes.push(code);
    this.resolveExited(code);
  }

  /**
   * Counts the handlers installed for SIGINT and SIGTERM.
   *
   * @returns The number of handlers.
   */
  handlerCount(): number {
    return this.listenerCount('SIGINT') + this.listenerCount('SIGTERM');
  }
}

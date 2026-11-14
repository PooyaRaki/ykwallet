// Test double for a TTY stdin. Only imported by tests.
import { EventEmitter } from 'node:events';
import type { TerminalInput } from '../types/cli.types.ts';

/** A fake TTY stdin that records raw-mode switches and lets tests type keystrokes. */
export class FakeTerminal extends EventEmitter implements TerminalInput {
  // biome-ignore lint/style/useNamingConvention: property name is defined by Node's tty.ReadStream.
  readonly isTTY: boolean;
  /** Raw-mode values set, in order. */
  readonly rawModes: boolean[] = [];
  /** Every chunk emitted, so tests can check they were zeroed. */
  readonly chunks: Buffer[] = [];
  /** Number of pause calls. */
  pauseCount = 0;
  /** Number of resume calls. */
  resumeCount = 0;
  /** Keystrokes queued for the next reads, one entry per read. */
  private readonly script: (string | Buffer)[][] = [];

  /**
   * @param isTty - Whether the fake is an interactive terminal.
   */
  constructor(isTty = true) {
    super();
    this.isTTY = isTty;
  }

  /**
   * Records a raw-mode switch.
   *
   * @param mode - New mode.
   */
  setRawMode(mode: boolean): void {
    this.rawModes.push(mode);
  }

  /** Starts a read: types the next scripted keystrokes, if any. */
  resume(): void {
    this.resumeCount += 1;
    const next = this.script.shift();
    if (next !== undefined) {
      queueMicrotask(() => this.type(...next));
    }
  }

  /** Records a pause. */
  pause(): void {
    this.pauseCount += 1;
  }

  /**
   * Emits keystrokes as data chunks.
   *
   * @param chunks - Chunks, as strings (UTF-8) or bytes.
   */
  type(...chunks: (string | Buffer)[]): void {
    for (const chunk of chunks) {
      const bytes = Buffer.from(chunk);
      this.chunks.push(bytes);
      this.emit('data', bytes);
    }
  }

  /**
   * Queues keystrokes for a future read; each call scripts one read.
   *
   * @param chunks - Chunks typed when that read starts.
   * @returns This terminal.
   */
  willType(...chunks: (string | Buffer)[]): this {
    this.script.push(chunks);
    return this;
  }
}

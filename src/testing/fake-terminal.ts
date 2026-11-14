// Test double for a TTY stdin. Only imported by tests.
import { EventEmitter } from 'node:events';
import { FakeOutput } from './fake-output.ts';
import type { TerminalInput } from '../types/cli.types.ts';

/** What a prompt written to the screen ends with. */
const PROMPT_END = ': ';

/**
 * A fake TTY stdin that records raw-mode switches and lets tests type keystrokes. Scripted keystrokes are typed
 * when a prompt appears on {@link FakeTerminal.screen}, like a user who answers what they see.
 */
export class FakeTerminal extends EventEmitter implements TerminalInput {
  // biome-ignore lint/style/useNamingConvention: property name is defined by Node's tty.ReadStream.
  readonly isTTY: boolean;
  /** Raw-mode values set, in order. */
  readonly rawModes: boolean[] = [];
  /** Every chunk emitted, so tests can check they were zeroed. */
  readonly chunks: Buffer[] = [];
  /** The stderr the fake user reads; each prompt written to it makes them type the next scripted keystrokes. */
  readonly screen: FakeOutput = new FakeOutput((text) => this.onScreen(text));
  /** Number of pause calls. */
  pauseCount = 0;
  /** Number of resume calls. */
  resumeCount = 0;
  /** Keystrokes queued for the next prompts, one entry per prompt. */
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

  /** Records a resume. */
  resume(): void {
    this.resumeCount += 1;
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
   * Queues keystrokes for a future prompt; each call scripts the answer to one prompt.
   *
   * @param chunks - Chunks typed when that prompt appears.
   * @returns This terminal.
   */
  willType(...chunks: (string | Buffer)[]): this {
    this.script.push(chunks);
    return this;
  }

  /**
   * Types the next scripted answer when a prompt appears.
   *
   * @param text - Text written to the screen.
   */
  private onScreen(text: string): void {
    const next = text.endsWith(PROMPT_END) ? this.script.shift() : undefined;
    if (next !== undefined) {
      queueMicrotask(() => this.type(...next));
    }
  }
}

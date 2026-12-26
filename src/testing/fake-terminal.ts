import { EventEmitter } from 'node:events';
import { FakeOutput } from '#src/testing/fake-output.ts';
import { PROMPT_END } from '#src/testing/testing.constants.ts';
import type { TerminalInput } from '#src/core/terminal/terminal.types.ts';

/**
 * A fake TTY stdin that records raw-mode switches and lets tests type keystrokes. Scripted keystrokes are typed
 * when a prompt appears on {@link FakeTerminal.screen}, like a user who answers what they see.
 */
export class FakeTerminal extends EventEmitter implements TerminalInput {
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
  /** Settles {@link opened}. */
  private readonly opening: PromiseWithResolvers<void> = Promise.withResolvers<void>();
  /** Keystrokes (or a stream event) queued for the next prompts, one entry per prompt. */
  private readonly script: ((string | Buffer)[] | 'end' | 'error')[] = [];

  /**
   * Creates a terminal with nothing scripted.
   *
   * @param {boolean} [isTty] - Whether stdin claims to be a TTY (default `true`).
   */
  constructor(isTty?: boolean) {
    super();
    this.isTTY = isTty ?? true;
  }

  /**
   * Records a raw-mode switch.
   *
   * @param {boolean} isRaw - `true` to enter raw mode.
   */
  setRawMode(isRaw: boolean): void {
    this.rawModes.push(isRaw);
  }

  /**
   * Resolves when a command starts reading the terminal, in raw mode. A guarded command loads its code before that.
   *
   * @returns {Promise<void>} The promise; it never settles when no command reads the terminal.
   */
  get opened(): Promise<void> {
    return this.opening.promise;
  }

  /** Records a resume, the last step of opening the terminal. */
  resume(): void {
    this.resumeCount += 1;
    this.opening.resolve();
  }

  /** Records a pause. */
  pause(): void {
    this.pauseCount += 1;
  }

  /**
   * Emits keystrokes as data chunks.
   *
   * @param {...(string | Buffer)} chunks - One data event per chunk.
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
   * @param {...(string | Buffer)} chunks - The data events to emit when that prompt appears.
   *
   * @returns {this} The terminal, so calls can be chained.
   */
  willType(...chunks: (string | Buffer)[]): this {
    this.script.push(chunks);
    return this;
  }

  /**
   * Queues a stream event for a future prompt: when that prompt appears, stdin ends or fails instead of answering.
   *
   * @param {'end' | 'error'} event - The stream event to emit.
   *
   * @returns {this} The terminal, so calls can be chained.
   */
  willEmit(event: 'end' | 'error'): this {
    this.script.push(event);
    return this;
  }

  /**
   * Types the next scripted answer (or emits the scripted event) when a prompt appears.
   *
   * @param {string} text - What was just written to the screen.
   */
  private onScreen(text: string): void {
    const next = text.endsWith(PROMPT_END) ? this.script.shift() : undefined;
    if (next === 'end') {
      queueMicrotask(() => this.emit('end'));
    } else if (next === 'error') {
      queueMicrotask(() => this.emit('error', new Error('EIO: i/o error, read')));
    } else if (Array.isArray(next)) {
      queueMicrotask(() => {
        for (const chunk of next) {
          this.type(chunk);
        }
      });
    }
  }
}

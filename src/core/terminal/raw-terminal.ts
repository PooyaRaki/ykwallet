import { TERMINAL_MESSAGES } from '#src/core/terminal/terminal.messages.ts';
import { KEY, TYPE_AHEAD_DRAIN_MS } from '#src/core/terminal/terminal.constants.ts';
import type {
  TextOutput,
  ByteHandler,
  ReadOptions,
  TerminalInput,
  RawTerminalOptions,
} from '#src/core/terminal/terminal.types.ts';

/**
 * Holds the terminal in raw mode for the whole interactive phase of the command. Input flows the whole time: while no
 * prompt is active every byte is discarded (Ctrl+C restores the terminal and reports an interrupt), so keystrokes typed
 * ahead can never become a key choice, a confirmation or the PIN, and are never echoed by the terminal. Every chunk
 * is zeroed once handled. If stdin ends or fails, the active prompt (and every later one) rejects with "Terminal
 * input closed", so the command fails instead of waiting forever.
 */
export class RawTerminal {
  private readonly terminal: TerminalInput;
  private readonly setRawMode: (mode: boolean) => unknown;
  private readonly options: RawTerminalOptions;
  /** Receives bytes while a prompt is active. */
  private handler: ((chunk: Buffer) => void) | undefined;
  /** Fails the active prompt when stdin ends or fails. */
  private failPrompt: ((error: Error) => void) | undefined;
  /** Set once stdin has ended or failed: no input will ever arrive. */
  private inputClosedError: Error | undefined;
  private state: 'idle' | 'reading' | 'closed' = 'idle';
  /** Bytes that arrived after a prompt's answer in the same chunk; zeroed once used or dropped. */
  private pending: Buffer | undefined;

  /**
   * Stores the terminal; use {@link RawTerminal.open}, which also switches it to raw mode.
   *
   * @param {TerminalInput} terminal - The stdin stream.
   * @param {(mode: boolean) => unknown} setRawMode - `terminal.setRawMode`, bound to the terminal.
   * @param {RawTerminalOptions} options - The interrupt callback and the type-ahead drain time.
   */
  private constructor(terminal: TerminalInput, setRawMode: (mode: boolean) => unknown, options: RawTerminalOptions) {
    this.terminal = terminal;
    this.setRawMode = setRawMode;
    this.options = options;
  }

  /**
   * Checks that stdin is an interactive terminal with raw mode, switches it to raw mode and starts discarding input.
   *
   * @param {TerminalInput} terminal - The stdin stream.
   * @param {RawTerminalOptions} options - The interrupt callback and the type-ahead drain time.
   *
   * @returns {RawTerminal} The raw terminal; the caller must {@link RawTerminal.close} it.
   * @throws {Error} If stdin is not a TTY or cannot switch to raw mode (nothing is changed then).
   */
  static open(terminal: TerminalInput, options: RawTerminalOptions): RawTerminal {
    const { setRawMode } = terminal;
    if (terminal.isTTY !== true || setRawMode === undefined) {
      throw new Error(TERMINAL_MESSAGES.notTty);
    }
    const raw = new RawTerminal(terminal, setRawMode.bind(terminal), options);
    raw.setRawMode(true);
    terminal.on('data', raw.onData);
    terminal.on('end', raw.onInputClosed);
    terminal.on('error', raw.onInputClosed);
    terminal.resume();
    return raw;
  }

  /**
   * Discards type-ahead, writes the prompt, then feeds keystrokes to the handler until it reports completion or
   * throws. A newline is written when the prompt ends, on every path. With `keepTypeAhead`, nothing is discarded: the
   * bytes left over after the previous such answer are fed first, and the bytes after this answer are kept for the next.
   *
   * @param {TextOutput} output - Where the prompt and the closing newline are written.
   * @param {string} prompt - The prompt text.
   * @param {ByteHandler} onByte - Called for each byte typed; returns `true` when the answer is complete.
   * @param {ReadOptions} [options] - Whether to keep type-ahead (default: discard it).
   *
   * @throws {Error} If the terminal is closed (before or during the drain), another prompt is active, stdin ends or fails
   * ("Terminal input closed"), or whatever the handler throws.
   */
  async read(output: TextOutput, prompt: string, onByte: ByteHandler, options?: ReadOptions): Promise<void> {
    this.assertCanRead();
    this.state = 'reading';
    try {
      const shouldKeep = options?.keepTypeAhead === true;
      await this.settleTypeAhead(shouldKeep);
      await this.awaitAnswer(output, prompt, onByte, shouldKeep);
    } finally {
      this.endRead();
    }
  }

  /**
   * Refuses a prompt the terminal cannot take now.
   *
   * @throws {Error} If the terminal is closed, another prompt is active, or stdin has ended or failed.
   */
  private assertCanRead(): void {
    if (this.state === 'closed') {
      throw new Error(TERMINAL_MESSAGES.closed);
    }
    if (this.state === 'reading') {
      throw new Error(TERMINAL_MESSAGES.promptActive);
    }
    this.assertInputOpen();
  }

  /**
   * Discards type-ahead before a prompt, unless it is kept: the bytes left over from the last answer are dropped and
   * whatever arrives during the drain time is discarded.
   *
   * @param {boolean} shouldKeep - Whether the prompt keeps type-ahead.
   *
   * @throws {Error} If the terminal closed during the drain (Ctrl+C typed ahead, or a signal), or stdin ended or failed.
   */
  private async settleTypeAhead(shouldKeep: boolean): Promise<void> {
    if (!shouldKeep) {
      this.dropPending();
      await new Promise((resolve) => {
        setTimeout(resolve, this.options.drainMs ?? TYPE_AHEAD_DRAIN_MS);
      });
    }
    if (this.isClosed()) {
      // Closed during the drain: no input will ever arrive.
      throw new Error(TERMINAL_MESSAGES.closed);
    }
    this.assertInputOpen();
  }

  /**
   * Writes the prompt and feeds keystrokes to the handler until the answer is complete. A newline is written when the
   * prompt ends, on every path.
   *
   * @param {TextOutput} output - Where the prompt and the closing newline are written.
   * @param {string} prompt - The prompt text.
   * @param {ByteHandler} onByte - Called for each byte typed; returns `true` when the answer is complete.
   * @param {boolean} shouldKeep - Whether the bytes after the answer are kept for the next prompt.
   *
   * @throws {Error} If stdin ends or fails ("Terminal input closed"), or whatever the handler throws.
   */
  private async awaitAnswer(
    output: TextOutput,
    prompt: string,
    onByte: ByteHandler,
    shouldKeep: boolean,
  ): Promise<void> {
    const { promise: done, resolve, reject } = Promise.withResolvers<void>();
    this.handler = this.answerHandler(onByte, shouldKeep, resolve, reject);
    this.failPrompt = reject;
    output.write(prompt);
    if (shouldKeep) {
      this.feedPending();
    }
    try {
      await done;
    } finally {
      output.write('\n');
    }
  }

  /**
   * Builds the chunk handler of a prompt: it feeds each byte to the prompt's handler and settles the answer once the
   * handler reports completion or throws.
   *
   * @param {ByteHandler} onByte - Called for each byte typed; returns `true` when the answer is complete.
   * @param {boolean} shouldKeep - Whether the bytes after the answer are kept for the next prompt.
   * @param {() => void} resolve - Completes the answer.
   * @param {(error: unknown) => void} reject - Fails the answer.
   *
   * @returns {(chunk: Buffer) => void} The handler; it unsets itself once the answer is settled.
   */
  private answerHandler(
    onByte: ByteHandler,
    shouldKeep: boolean,
    resolve: () => void,
    reject: (error: unknown) => void,
  ): (chunk: Buffer) => void {
    return (chunk: Buffer): void => {
      try {
        const end = chunk.findIndex((byte) => onByte(byte));
        if (end !== -1) {
          this.handler = undefined;
          if (shouldKeep) {
            this.keepRest(chunk.subarray(end + 1));
          }
          resolve();
        }
      } catch (error) {
        this.handler = undefined;
        reject(error);
      }
    };
  }

  /**
   * Ends a prompt: no handler is left, and the terminal is idle again unless it was closed meanwhile.
   */
  private endRead(): void {
    this.handler = undefined;
    this.failPrompt = undefined;
    if (this.state === 'reading') {
      this.state = 'idle';
    }
  }

  /**
   * Keeps the bytes that came after an answer in the same chunk, for the next prompt that keeps type-ahead.
   *
   * @param {Buffer} rest - The bytes after the answer; copied, as the chunk is zeroed.
   */
  private keepRest(rest: Buffer): void {
    this.dropPending();
    this.pending = rest.length > 0 ? Buffer.from(rest) : undefined;
  }

  /** Feeds the kept bytes to the active prompt, then zeroes them. */
  private feedPending(): void {
    const { pending, handler } = this;
    this.pending = undefined;
    if (pending !== undefined) {
      handler?.(pending);
      pending.fill(0);
    }
  }

  /** Zeroes and forgets the kept bytes. */
  private dropPending(): void {
    this.pending?.fill(0);
    this.pending = undefined;
  }

  /**
   * Throws once stdin has ended or failed. A method, so the check is not narrowed away across an `await`.
   *
   * @throws {Error} "Terminal input closed" once stdin has ended or failed.
   */
  private assertInputOpen(): void {
    if (this.inputClosedError !== undefined) {
      throw this.inputClosedError;
    }
  }

  /**
   * Tells whether the terminal has been closed. A method, so the check is not narrowed away across an `await`.
   *
   * @returns {boolean} `true` once {@link RawTerminal.close} has run.
   */
  private isClosed(): boolean {
    return this.state === 'closed';
  }

  /** Leaves raw mode, stops listening and pauses the stream so the process can exit. Safe to call more than once. */
  close(): void {
    if (this.state === 'closed') {
      return;
    }
    this.state = 'closed';
    this.dropPending();
    this.terminal.removeListener('data', this.onData);
    this.terminal.removeListener('end', this.onInputClosed);
    this.terminal.removeListener('error', this.onInputClosed);
    this.setRawMode(false);
    this.terminal.pause();
  }

  /** Records that stdin ended or failed (the error itself is not shown) and fails the active prompt, if any. */
  private readonly onInputClosed = (): void => {
    this.inputClosedError = new Error(TERMINAL_MESSAGES.inputClosed);
    this.handler = undefined;
    this.failPrompt?.(this.inputClosedError);
  };

  /**
   * Routes a chunk to the active prompt, or discards it (reporting Ctrl+C), then zeroes it.
   *
   * @param {Buffer} chunk - Bytes read from stdin; zeroed before this returns.
   */
  private readonly onData = (chunk: Buffer): void => {
    try {
      if (this.handler !== undefined) {
        this.handler(chunk);
      } else if (chunk.includes(KEY.CTRL_C)) {
        this.close();
        this.options.onInterrupt();
      }
    } finally {
      chunk.fill(0);
    }
  };
}

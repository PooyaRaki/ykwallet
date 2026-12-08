import { TERMINAL_MESSAGES } from '#src/core/terminal/terminal.messages.ts';
import { KEY, TYPE_AHEAD_DRAIN_MS } from '#src/core/terminal/terminal.constants.ts';
import type { TextOutput, ByteHandler, TerminalInput, RawTerminalOptions } from '#src/core/terminal/terminal.types.ts';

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
   * throws. A newline is written when the prompt ends, on every path.
   *
   * @param {TextOutput} output - Where the prompt and the closing newline are written.
   * @param {string} prompt - The prompt text.
   * @param {ByteHandler} onByte - Called for each byte typed; returns `true` when the answer is complete.
   *
   * @throws {Error} If the terminal is closed (before or during the drain), another prompt is active, stdin ends or fails
   * ("Terminal input closed"), or whatever the handler throws.
   */
  async read(output: TextOutput, prompt: string, onByte: ByteHandler): Promise<void> {
    if (this.state === 'closed') {
      throw new Error(TERMINAL_MESSAGES.closed);
    }
    if (this.state === 'reading') {
      throw new Error(TERMINAL_MESSAGES.promptActive);
    }
    this.assertInputOpen();
    this.state = 'reading';
    try {
      await new Promise((wake) => setTimeout(wake, this.options.drainMs ?? TYPE_AHEAD_DRAIN_MS));
      if (this.isClosed()) {
        // Closed during the drain (Ctrl+C typed ahead, or a signal): no input will ever arrive.
        throw new Error(TERMINAL_MESSAGES.closed);
      }
      this.assertInputOpen();
      const { promise: done, resolve, reject } = Promise.withResolvers<void>();
      this.handler = (chunk: Buffer): void => {
        try {
          if (chunk.some((byte) => onByte(byte))) {
            this.handler = undefined;
            resolve();
          }
        } catch (error) {
          this.handler = undefined;
          reject(error);
        }
      };
      this.failPrompt = reject;
      output.write(prompt);
      try {
        await done;
      } finally {
        output.write('\n');
      }
    } finally {
      this.handler = undefined;
      this.failPrompt = undefined;
      if (this.state === 'reading') {
        this.state = 'idle';
      }
    }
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

import { INPUT_CLOSED_MESSAGE, KEY, TYPE_AHEAD_DRAIN_MS } from './cli.constants.ts';
import type { TerminalInput, TextOutput } from '../types/cli.types.ts';

/**
 * Handles one keystroke byte of an active prompt.
 *
 * @param byte - The byte.
 * @returns True when input is complete.
 * @throws To abort input (cancel, too long).
 */
export type ByteHandler = (byte: number) => boolean;

/** How the raw terminal behaves. */
export interface RawTerminalOptions {
  /**
   * Called (after the terminal is restored) when Ctrl+C is typed while no prompt is active. Raw mode turns off the
   * terminal's own SIGINT, so the caller raises it.
   */
  readonly onInterrupt: () => void;
  /** How long to discard type-ahead before each prompt is written. */
  readonly drainMs?: number;
}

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
   * @param terminal - Input stream (a TTY).
   * @param setRawMode - Its raw-mode switch.
   * @param options - Interrupt callback and drain delay.
   */
  private constructor(terminal: TerminalInput, setRawMode: (mode: boolean) => unknown, options: RawTerminalOptions) {
    this.terminal = terminal;
    this.setRawMode = setRawMode;
    this.options = options;
  }

  /**
   * Checks that stdin is an interactive terminal with raw mode, switches it to raw mode and starts discarding input.
   *
   * @param terminal - Input stream.
   * @param options - Interrupt callback and drain delay.
   * @returns The raw terminal; the caller must {@link RawTerminal.close} it.
   * @throws If stdin is not a TTY or cannot switch to raw mode (nothing is changed then).
   */
  static open(terminal: TerminalInput, options: RawTerminalOptions): RawTerminal {
    const { setRawMode } = terminal;
    if (terminal.isTTY !== true || setRawMode === undefined) {
      throw new Error('This command must be run on an interactive terminal (stdin is not a TTY)');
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
   * @param output - Where the prompt goes.
   * @param prompt - Prompt text.
   * @param onByte - Keystroke handler.
   * @throws If the terminal is closed (before or during the drain), another prompt is active, stdin ends or fails
   * ("Terminal input closed"), or whatever the handler throws.
   */
  async read(output: TextOutput, prompt: string, onByte: ByteHandler): Promise<void> {
    if (this.state === 'closed') {
      throw new Error('The terminal is closed');
    }
    if (this.state === 'reading') {
      throw new Error('A terminal prompt is already active');
    }
    this.assertInputOpen();
    this.state = 'reading';
    try {
      await new Promise((wake) => setTimeout(wake, this.options.drainMs ?? TYPE_AHEAD_DRAIN_MS));
      if (this.isClosed()) {
        // Closed during the drain (Ctrl+C typed ahead, or a signal): no input will ever arrive.
        throw new Error('The terminal is closed');
      }
      this.assertInputOpen();
      const { promise: done, resolve, reject } = Promise.withResolvers<void>();
      this.handler = (chunk): void => {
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
   * @throws "Terminal input closed" once stdin has ended or failed.
   */
  private assertInputOpen(): void {
    if (this.inputClosedError !== undefined) {
      throw this.inputClosedError;
    }
  }

  /**
   * Tells whether the terminal has been closed. A method, so the check is not narrowed away across an `await`.
   *
   * @returns True once {@link RawTerminal.close} has run.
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
    this.inputClosedError = new Error(INPUT_CLOSED_MESSAGE);
    this.handler = undefined;
    this.failPrompt?.(this.inputClosedError);
  };

  /**
   * Routes a chunk to the active prompt, or discards it (reporting Ctrl+C), then zeroes it.
   *
   * @param chunk - Bytes typed.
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

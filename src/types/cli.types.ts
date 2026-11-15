import type { Hex } from 'viem';
import type { SigningRequest } from '#src/types/safe.types.ts';
import type { RawTerminal } from '#src/terminal/raw-terminal.ts';
import type { PcscFactory, ReaderTiming, SessionGuard, AvailableYubiKey } from '#src/types/yubikey.types.ts';

/** The terminal input stream (process.stdin in production, a fake in tests). */
export interface TerminalInput {
  /** True when the stream is an interactive terminal. */
  // biome-ignore lint/style/useNamingConvention: property name is defined by Node's tty.ReadStream.
  readonly isTTY?: boolean | undefined;
  /** Switches raw mode on or off. Only present on TTY streams. */
  readonly setRawMode?: ((mode: boolean) => unknown) | undefined;
  readonly on: {
    (event: 'data', listener: (chunk: Buffer) => void): unknown;
    /** Stdin closed (EOF): no more input will arrive. */
    (event: 'end', listener: () => void): unknown;
    /** Stdin failed: no more input will arrive. */
    (event: 'error', listener: (error: Error) => void): unknown;
  };
  readonly removeListener: {
    (event: 'data', listener: (chunk: Buffer) => void): unknown;
    (event: 'end', listener: () => void): unknown;
    (event: 'error', listener: (error: Error) => void): unknown;
  };
  /** Starts the flow of `data` events. */
  readonly resume: () => unknown;
  /** Stops the flow of `data` events so the process can exit. */
  readonly pause: () => unknown;
}

/** A text sink (process.stderr / process.stdout in production). */
export interface TextOutput {
  readonly write: (text: string) => unknown;
}

/** Termination signals the sign command handles (interactive phase and card session). */
export type TerminationSignal = 'SIGINT' | 'SIGTERM' | 'SIGHUP';

/** The process signal API (`process` in production, a fake in tests). */
export interface ProcessSignals {
  readonly on: (signal: TerminationSignal, listener: () => void) => unknown;
  readonly removeListener: (signal: TerminationSignal, listener: () => void) => unknown;
  /** Ends the process with an exit code. */
  readonly exit: (code: number) => unknown;
  /** Sends a signal to this process (raw mode stops the terminal from raising SIGINT on Ctrl+C itself). */
  readonly raise: (signal: TerminationSignal) => unknown;
}

/** Validated command-line arguments. */
export interface CliArguments {
  /** The Safe transaction, as JSON text, to verify and sign. */
  readonly transactionJson: string;
  /** Pins the signing key to this address, if given. */
  readonly signer: Hex | undefined;
  /** Allow signing with a card that violates the card policy. */
  readonly acceptInsecureCard: boolean;
}

/** Everything the signing command needs from the outside world. */
export interface CliDependencies {
  /** Command-line arguments after the script name. */
  readonly args: readonly string[];
  /** Interactive terminal input (key choice, confirmation, PIN); held in raw mode for the whole command. */
  readonly terminal: TerminalInput;
  /** Prompts, progress, warnings and errors. */
  readonly stderr: TextOutput;
  /** Only the final signature. */
  readonly stdout: TextOutput;
  /** Signal handling, so a signal during the card session still resets the card. */
  readonly signals: ProcessSignals;
  /** Creates the PC/SC context. */
  readonly createPcscContext: PcscFactory;
  /** Reader wait timings (defaults to the production values). */
  readonly timing?: ReaderTiming;
}

/** What an interactive step needs to ask the user something: the raw terminal to read from, stderr to write to. */
export interface PromptIo {
  readonly terminal: RawTerminal;
  readonly stderr: TextOutput;
}

/**
 * Handles one keystroke byte of an active prompt.
 *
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

/** What the signing session needs. */
export interface SessionContext {
  readonly deps: CliDependencies;
  readonly terminal: RawTerminal;
  readonly key: AvailableYubiKey;
  readonly request: SigningRequest;
  readonly acceptInsecureCard: boolean;
}

/** The raw terminal and the signal handlers, both set up once for the whole interactive command. */
export interface InteractivePhase {
  readonly terminal: RawTerminal;
  readonly signalHandlers: SignalHandlers;
}

/** The command's SIGINT/SIGTERM/SIGHUP handlers. */
export interface SignalHandlers {
  /** Tells the handlers a card session is open, so a signal resets the card before exiting. */
  readonly guardSession: SessionGuard;
  /**
   * Runs `work` with signals held back: the first signal that arrives is remembered (later ones are ignored) and
   * handled as usual once `work` settles. Without a signal it returns, or rethrows, what `work` did. With a signal
   * pending the process exits instead, so the returned promise may never settle: if `work` failed (a failed key
   * import or generation), the process exits with that signal's code before the caller can show
   * `KEY_ABANDONED_MESSAGE`.
   * Not re-entrant: do not call it again from inside `work`, as the inner call would stop the deferral early.
   */
  readonly deferWhile: <T>(work: () => Promise<T>) => Promise<T>;
  /** Removes the handlers. */
  readonly remove: () => void;
}

/** What to ask for. */
export interface InputRequest {
  /** Prompt written before reading. */
  readonly prompt: string;
  /** What is being entered, used in error messages (e.g. `PIN`). */
  readonly label: string;
}

/** A visible input request. */
export interface VisibleInputRequest extends InputRequest {
  /**
   * Every accepted answer. A character is echoed in clear only if the text so far, including it, is a prefix of one
   * of them; any other character is echoed as `*` and makes the answer invalid.
   */
  readonly validAnswers: readonly string[];
}

/** A masked input request. */
export interface MaskedInputRequest extends InputRequest {
  /** Size of the fixed working buffer; longer input is an error. */
  readonly maxBytes: number;
}

/** What a visible prompt has read so far. */
export interface VisibleLineState {
  /** The answer so far: always a prefix of an accepted answer. */
  line: string;
  /** Characters typed after the text stopped being a prefix of an accepted answer (echoed as `*`, not kept). */
  overflow: number;
}

/** The wording of the PIN tries check for one PIN. */
export interface PinTriesCopy {
  /** Label of the line that prints the tries left (a colon and the number follow). */
  readonly triesLabel: string;
  /** Refusal when no tries are left. */
  readonly blockedMessage: string;
  /** Prompt that asks for `yes` when one try is left. */
  readonly lastTryPrompt: string;
}

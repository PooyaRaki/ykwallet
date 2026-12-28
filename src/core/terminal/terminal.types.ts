import type { RawTerminal } from '#src/core/terminal/raw-terminal.ts';

/** The terminal input stream (process.stdin in production, a fake in tests). */
export interface TerminalInput {
  /** True when the stream is an interactive terminal. */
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
  /**
   * Whether the stream shows at least `count` colours (16 by default); only Node's TTY streams have it, and it honours
   * `NO_COLOR` and `FORCE_COLOR`.
   */
  readonly hasColors?: ((count?: number) => boolean) | undefined;
}

/**
 * A text sink that may be a terminal (process.stderr in production). It also takes bytes, so a secret can be shown from
 * a buffer the caller zeroes afterwards instead of from a string, which cannot be zeroed.
 */
export interface TerminalOutput extends TextOutput {
  readonly write: (chunk: string | Uint8Array) => unknown;
  /** `true` only when the stream is a terminal; a redirect to a file or pipe leaves it `false` or unset. */
  readonly isTTY?: boolean | undefined;
  /** The terminal's width in columns, when it is a terminal. */
  readonly columns?: number | undefined;
  /** The terminal's height in rows, when it is a terminal. */
  readonly rows?: number | undefined;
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

/** What an interactive step needs to ask the user something: the raw terminal to read from, stderr to write to. */
export interface PromptIo {
  readonly terminal: RawTerminal;
  readonly stderr: TextOutput;
}

/** A {@link PromptIo} whose stderr may be a terminal and takes bytes, for a step that shows a secret. */
export interface TerminalIo extends PromptIo {
  readonly stderr: TerminalOutput;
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

/** How one prompt reads. */
export interface ReadOptions {
  /**
   * Takes keys typed before the prompt was written instead of discarding them: only for prompts whose keys can never
   * be a secret or a confirmation, such as moving through a form, so a held or fast-tapped key is not lost.
   */
  readonly keepTypeAhead?: boolean;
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
  /** Size of the fixed working buffer; longer input is an error, unless `showsLength` is set. */
  readonly maxBytes: number;
  /**
   * Shows one `*` per character typed, which tells anyone who sees the screen its length. Input past `maxBytes` is
   * then ignored, as the missing `*` shows. Default: shows nothing.
   */
  readonly showsLength?: boolean;
}

/** A free-text input request (a URL, an address, hex data). */
export interface TextInputRequest extends InputRequest {
  /** The most characters accepted; longer input is an error. */
  readonly maxLength: number;
  /** The most characters echoed; past it the echo ends in `…`, so a pasted value stays on one row. Default: all. */
  readonly echoLimit?: number;
}

/** One field of a form: what it is, how it is checked, and what Enter on an empty answer takes. */
export interface FormField {
  /** The key of the value in the result. */
  readonly key: string;
  /** What the field is, shown in the form and the prompt. */
  readonly label: string;
  /** The expected format, shown in the prompt. */
  readonly hint: string;
  /** The value taken on an empty answer; `undefined` makes the field required. */
  readonly defaultValue: string | undefined;
  /** The most characters accepted. */
  readonly maxLength: number;
  /** Checks a value: the reason it is refused, or `undefined` when it is fine. */
  readonly check: (value: string) => string | undefined;
}

/** The words a form shows around its fields. */
export interface FormRequest {
  /** The heading above the fields. */
  readonly title: string;
  /** The last row, which finishes the form once every field has a value. */
  readonly done: string;
}

/** Where a form stands: its fields and values, the selected row, and a notice to show once. */
export interface FormState {
  readonly fields: readonly FormField[];
  /** The values so far, by key. */
  readonly values: Map<string, string>;
  /** The selected row: a field's index, or the fields' count for the finishing row. */
  selected: number;
  /** Shown under the form the next time it is drawn, then dropped. */
  notice: string | undefined;
}

/** A key that moves through a list or picks its item. */
export type NavigationKey = 'up' | 'down' | 'select';

/** What a visible prompt has read so far. */
export interface VisibleLineState {
  /** The answer so far: always a prefix of an accepted answer. */
  line: string;
  /** Characters typed after the text stopped being a prefix of an accepted answer (echoed as `*`, not kept). */
  overflow: number;
}

/**
 * Installed right after a session opens and released once it is closed (e.g. signal handlers).
 *
 * @param close - Closes the session (idempotent).
 * @returns A function that uninstalls the guard.
 */
export type SessionGuard = (close: () => Promise<void>) => () => void;

/** The process streams and signals an interactive command runs with. */
export interface CommandIo {
  /** Interactive terminal input (key choice, confirmation, PIN); held in raw mode for the whole command. */
  readonly terminal: TerminalInput;
  /** Prompts, progress, warnings and errors. */
  readonly stderr: TerminalOutput;
  /** Only the command's result (the signature, the address). */
  readonly stdout: TerminalOutput;
  /** Signal handling, so a signal during the card session still resets the card. */
  readonly signals: ProcessSignals;
}

/** A coin whose symbol is shown in its brand colour. */
export type CoinRole = 'bitcoin' | 'ethereum';

/** What a piece of text means on screen; each role has one colour (see `STYLE_FORMAT`). */
export type StyleRole = 'heading' | 'success' | 'warning' | 'danger' | 'prompt' | 'muted' | 'value' | CoinRole;

/** Colours text by its role; returns the text unchanged when colour is off. */
export type Paint = (text: string, role: StyleRole) => string;

/** How a box is drawn. */
export interface BoxOptions {
  /** Shown in the top border; may hold an emoji. */
  readonly title?: string;
  /** Colour of the border and the title. */
  readonly role: StyleRole;
}

/** The prompts and limits of a secret that is typed twice. */
export interface ConfirmedEntryRequest {
  /** First prompt. */
  readonly prompt: string;
  /** Prompt for the second entry. */
  readonly repeatPrompt: string;
  /** Name used in input errors. */
  readonly label: string;
  /** Longest input in bytes. */
  readonly maxBytes: number;
}

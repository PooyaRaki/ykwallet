import type { Hex } from 'viem';
import type { PcscFactory, ReaderTiming } from './yubikey.types.ts';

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
  /** Path of the Safe transaction JSON file to verify and sign. */
  readonly transactionFile: string;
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

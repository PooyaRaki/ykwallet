import type { PcscFactory, ReaderTiming } from '#src/device/yubikey.types.ts';
import type { TextOutput, TerminalInput, ProcessSignals } from '#src/terminal/terminal.types.ts';

/** Everything the sign and setup commands need from the outside world. */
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

/** The wording of the PIN tries check for one PIN. */
export interface PinTriesCopy {
  /** Label of the line that prints the tries left (a colon and the number follow). */
  readonly triesLabel: string;
  /** Refusal when no tries are left. */
  readonly blockedMessage: string;
  /** Prompt that asks for `yes` when one try is left. */
  readonly lastTryPrompt: string;
}

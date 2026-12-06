import type { TerminalOutput } from '#src/terminal/terminal.types.ts';

/** A text sink that records what was written. */
export class FakeOutput implements TerminalOutput {
  /** Everything written. */
  text = '';
  /** Whether the sink claims to be a terminal; a test sets it to `false` to act as a redirect. */
  isTTY = true;
  private readonly onWrite: ((text: string) => void) | undefined;

  /**
   * Creates an empty sink.
   *
   * @param {(text: string) => void} [onWrite] - Called after each write (lets a fake user react to prompts).
   */
  constructor(onWrite?: (text: string) => void) {
    this.onWrite = onWrite;
  }

  /**
   * Records text.
   *
   * @param {string} text - The text written.
   */
  write(text: string): void {
    this.text += text;
    this.onWrite?.(text);
  }
}

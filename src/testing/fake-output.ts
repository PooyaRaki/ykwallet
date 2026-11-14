// Test double for an output stream. Only imported by tests.
import type { TextOutput } from '../types/cli.types.ts';

/** A text sink that records what was written. */
export class FakeOutput implements TextOutput {
  /** Everything written. */
  text = '';
  private readonly onWrite: ((text: string) => void) | undefined;

  /**
   * @param onWrite - Called after each write (lets a fake user react to prompts).
   */
  constructor(onWrite?: (text: string) => void) {
    this.onWrite = onWrite;
  }

  /**
   * Records text.
   *
   * @param text - Text written.
   */
  write(text: string): void {
    this.text += text;
    this.onWrite?.(text);
  }
}

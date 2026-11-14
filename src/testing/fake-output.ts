// Test double for an output stream. Only imported by tests.
import type { TextOutput } from '../types/cli.types.ts';

/** A text sink that records what was written. */
export class FakeOutput implements TextOutput {
  /** Everything written. */
  text = '';

  /**
   * Records text.
   *
   * @param text - Text written.
   */
  write(text: string): void {
    this.text += text;
  }
}

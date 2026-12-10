import type { TerminalOutput } from '#src/core/terminal/terminal.types.ts';

/** A terminal sink that records what was written, as text and as the byte chunks themselves. */
export class FakeOutput implements TerminalOutput {
  /** Everything written, bytes decoded as UTF-8 at the moment they were written. */
  text = '';
  /** Whether the sink claims to be a terminal; a test sets it to `false` to act as a redirect. */
  isTTY = true;
  /** The terminal's width; a test sets it to let a form draw itself again in place. */
  columns: number | undefined = undefined;
  /** The terminal's height; a test sets it to check a form too tall to draw again in place. */
  rows: number | undefined = undefined;
  /** The byte chunks written, by reference: a test can check the writer zeroed them afterwards. */
  readonly byteChunks: Uint8Array[] = [];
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
   * Records a chunk of text or bytes.
   *
   * @param {string | Uint8Array} chunk - The text, or the bytes, written.
   */
  write(chunk: string | Uint8Array): void {
    let text = chunk;
    if (typeof text !== 'string') {
      this.byteChunks.push(text);
      text = Buffer.from(text).toString('utf8');
    }
    this.text += text;
    this.onWrite?.(text);
  }
}

import { displayWidth } from '#src/core/terminal/layout.ts';
import { CURSOR, ERASE_CHARACTER } from '#src/core/terminal/terminal.constants.ts';
import type { TextOutput, TerminalOutput } from '#src/core/terminal/terminal.types.ts';

/**
 * Where a form is drawn: stderr, recording what was written since the last drawing so the next one can go over it.
 * Drawing over needs a terminal of known width; on anything else (a redirect, a test) each drawing goes below the last.
 */
export class FormScreen {
  /** Writes to stderr, recording the text. */
  readonly output: TextOutput;
  private readonly stderr: TerminalOutput;
  private written = '';

  /**
   * Wraps stderr.
   *
   * @param {TerminalOutput} stderr - Where the form is drawn.
   */
  constructor(stderr: TerminalOutput) {
    this.stderr = stderr;
    this.output = {
      write: (text: string): unknown => this.record(text),
      hasColors: stderr.hasColors?.bind(stderr),
    };
  }

  /**
   * Clears what was written since the last call, when the terminal allows it, and starts recording again. A drawing
   * taller than the terminal has scrolled partly out of reach, so it stays, and the next one goes below it.
   */
  clear(): void {
    const { columns, rows } = this.stderr;
    if (this.stderr.isTTY === true && columns !== undefined) {
      const taken = this.rowsTaken(columns);
      if (rows === undefined || taken < rows) {
        this.stderr.write(`${CURSOR.introducer}${taken}${CURSOR.up}${CURSOR.clearBelow}`);
      }
    }
    this.written = '';
  }

  /**
   * Writes text to stderr and records it.
   *
   * @param {string} text - The text.
   *
   * @returns {unknown} What stderr's write returns.
   */
  private record(text: string): unknown {
    this.written += text;
    return this.stderr.write(text);
  }

  /**
   * Counts the screen rows the recorded text took above the cursor, which sits at the start of a line.
   *
   * @param {number} columns - The terminal's width.
   *
   * @returns {number} The rows to go up to reach the start of the recording.
   */
  private rowsTaken(columns: number): number {
    // Each backspace echoed `\b \b` after the character it erased: drop both, so only what stayed on screen counts.
    let plain = this.written;
    let erase = plain.indexOf(ERASE_CHARACTER);
    while (erase > 0) {
      plain = `${plain.slice(0, erase - 1)}${plain.slice(erase + ERASE_CHARACTER.length)}`;
      erase = plain.indexOf(ERASE_CHARACTER);
    }
    const lines = plain.split('\n').slice(0, -1);
    return lines.reduce((rows, line) => rows + Math.max(1, Math.ceil(displayWidth(line) / columns)), 0);
  }
}

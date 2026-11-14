import type { RawTerminal } from './raw-terminal.ts';
import type { TextOutput } from '../types/cli.types.ts';
import { InputCancelledError } from './input-cancelled-error.ts';
import { KEY, UTF8, ERASE_CHARACTER, PRINTABLE_ASCII, OVERFLOW_ECHO } from './cli.constants.ts';

/** What to ask for. */
interface InputRequest {
  /** Prompt written before reading. */
  readonly prompt: string;
  /** What is being entered, used in error messages (e.g. `PIN`). */
  readonly label: string;
}

/** A visible input request. */
interface VisibleInputRequest extends InputRequest {
  /** Longest valid answer; characters beyond it are echoed as `*` and make the answer invalid. */
  readonly maxLength: number;
}

/** A masked input request. */
interface MaskedInputRequest extends InputRequest {
  /** Size of the fixed working buffer; longer input is an error. */
  readonly maxBytes: number;
}

/**
 * Checks for Enter (CR or LF).
 *
 * @param byte - Keystroke byte.
 * @returns True for Enter.
 */
function isEnter(byte: number): boolean {
  return byte === KEY.CARRIAGE_RETURN || byte === KEY.LINE_FEED;
}

/**
 * Checks for backspace (DEL or BS).
 *
 * @param byte - Keystroke byte.
 * @returns True for backspace.
 */
function isBackspace(byte: number): boolean {
  return byte === KEY.DELETE || byte === KEY.BACKSPACE;
}

/**
 * Throws on Ctrl+C or Ctrl+D.
 *
 * @param byte - Keystroke byte.
 * @param label - What is being entered.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
function assertNotCancelled(byte: number, label: string): void {
  if (byte === KEY.CTRL_C || byte === KEY.CTRL_D) {
    throw new InputCancelledError(`${label} entry cancelled`);
  }
}

/**
 * Drops the last UTF-8 character from a buffer: trailing continuation bytes plus their lead byte.
 *
 * @param buffer - Working buffer (the removed bytes are zeroed).
 * @param length - Number of bytes in use.
 * @returns The new length.
 */
function removeLastCharacter(buffer: Buffer, length: number): number {
  let end = length;
  while (end > 0 && ((buffer[end - 1] ?? 0) & UTF8.TOP_BITS_MASK) === UTF8.CONTINUATION) {
    end -= 1;
  }
  const leadByte = buffer[end - 1] ?? 0;
  if (end > 0 && (end === length || leadByte >= UTF8.MIN_LEAD)) {
    end -= 1;
  }
  buffer.fill(0, end, length);
  return end;
}

/** What a visible prompt has read so far. */
interface VisibleLineState {
  /** The answer, at most the prompt's maximum length. */
  line: string;
  /** Characters typed beyond the maximum length (echoed as `*`, not kept). */
  overflow: number;
}

/**
 * Handles backspace on a visible prompt: removes an extra character first, then the last kept one.
 *
 * @param state - What was read so far.
 * @param output - Where the echo goes.
 */
function eraseVisible(state: VisibleLineState, output: TextOutput): void {
  if (state.overflow > 0) {
    state.overflow -= 1;
  } else if (state.line.length > 0) {
    state.line = state.line.slice(0, -1);
  } else {
    return;
  }
  output.write(ERASE_CHARACTER);
}

/**
 * Adds a printable character to a visible prompt: kept and echoed up to the maximum length, counted and echoed as
 * `*` beyond it.
 *
 * @param state - What was read so far.
 * @param character - The character typed.
 * @param maxLength - Longest valid answer.
 * @param output - Where the echo goes.
 */
function appendVisible(state: VisibleLineState, character: string, maxLength: number, output: TextOutput): void {
  if (state.line.length < maxLength) {
    state.line += character;
    output.write(character);
  } else {
    state.overflow += 1;
    output.write(OVERFLOW_ECHO);
  }
}

/**
 * Reads secret input (the PIN) from the raw terminal into a fixed buffer, echoing nothing. Keystrokes typed before
 * the prompt is written are discarded. The input is never turned into a string, nor trimmed. The working buffer is
 * zeroed on every path.
 *
 * @param terminal - The raw terminal.
 * @param output - Where the prompt goes (stderr).
 * @param request - Prompt, label and maximum length.
 * @returns A right-sized copy of the bytes typed; the caller must zero it.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 * @throws If the input exceeds `maxBytes`.
 */
export async function readMaskedInput(
  terminal: RawTerminal,
  output: TextOutput,
  request: MaskedInputRequest,
): Promise<Buffer> {
  const { label, maxBytes } = request;
  const working = Buffer.alloc(maxBytes);
  let length = 0;
  try {
    await terminal.read(output, request.prompt, (byte) => {
      assertNotCancelled(byte, label);
      if (isEnter(byte)) {
        return true;
      }
      if (isBackspace(byte)) {
        length = removeLastCharacter(working, length);
      } else if (length < maxBytes) {
        working[length] = byte;
        length += 1;
      } else {
        throw new Error(`${label} is longer than ${maxBytes} bytes`);
      }
      return false;
    });
    const result = Buffer.alloc(length);
    working.copy(result, 0, 0, length);
    return result;
  } finally {
    working.fill(0);
  }
}

/**
 * Reads a short visible answer (a number, `y`, `sign`) from the raw terminal, echoing printable ASCII itself.
 * Other control and non-ASCII bytes are ignored. Keystrokes typed before the prompt is written are discarded.
 * Characters beyond `maxLength` are not kept: each is echoed as `*` (backspace removes them first), and Enter then
 * rejects the answer. So the line never grows past `maxLength`, and a PIN typed here by mistake is mostly masked.
 *
 * @param terminal - The raw terminal.
 * @param output - Where the prompt and echo go (stderr).
 * @param request - Prompt, label and maximum length.
 * @returns The line typed, at most `maxLength` characters.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 * @throws If more than `maxLength` characters were typed.
 */
export async function readVisibleLine(
  terminal: RawTerminal,
  output: TextOutput,
  request: VisibleInputRequest,
): Promise<string> {
  const { label, maxLength } = request;
  const state: VisibleLineState = { line: '', overflow: 0 };
  await terminal.read(output, request.prompt, (byte) => {
    assertNotCancelled(byte, label);
    if (isEnter(byte)) {
      return true;
    }
    if (isBackspace(byte)) {
      eraseVisible(state, output);
    } else if (byte >= PRINTABLE_ASCII.FIRST && byte <= PRINTABLE_ASCII.LAST) {
      appendVisible(state, String.fromCharCode(byte), maxLength, output);
    }
    return false;
  });
  if (state.overflow > 0) {
    throw new Error(`${label} is longer than ${maxLength} character${maxLength === 1 ? '' : 's'}`);
  }
  return state.line;
}

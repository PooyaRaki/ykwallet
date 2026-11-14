import type { RawTerminal } from './raw-terminal.ts';
import type { TextOutput } from '../types/cli.types.ts';
import { InputCancelledError } from './input-cancelled-error.ts';
import { KEY, UTF8, ERASE_CHARACTER, PRINTABLE_ASCII, MAX_VISIBLE_INPUT_LENGTH } from './cli.constants.ts';

/** What to ask for. */
interface InputRequest {
  /** Prompt written before reading. */
  readonly prompt: string;
  /** What is being entered, used in error messages (e.g. `PIN`). */
  readonly label: string;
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
 *
 * @param terminal - The raw terminal.
 * @param output - Where the prompt and echo go (stderr).
 * @param request - Prompt and label.
 * @returns The line typed.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 * @throws If the answer exceeds {@link MAX_VISIBLE_INPUT_LENGTH} characters.
 */
export async function readVisibleLine(
  terminal: RawTerminal,
  output: TextOutput,
  request: InputRequest,
): Promise<string> {
  const { label } = request;
  let line = '';
  await terminal.read(output, request.prompt, (byte) => {
    assertNotCancelled(byte, label);
    if (isEnter(byte)) {
      return true;
    }
    if (isBackspace(byte)) {
      if (line.length > 0) {
        line = line.slice(0, -1);
        output.write(ERASE_CHARACTER);
      }
    } else if (byte >= PRINTABLE_ASCII.FIRST && byte <= PRINTABLE_ASCII.LAST) {
      if (line.length === MAX_VISIBLE_INPUT_LENGTH) {
        throw new Error(`${label} is longer than ${MAX_VISIBLE_INPUT_LENGTH} characters`);
      }
      const character = String.fromCharCode(byte);
      line += character;
      output.write(character);
    }
    return false;
  });
  return line;
}

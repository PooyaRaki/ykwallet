import { InputCancelledError } from './input-cancelled-error.ts';
import type { TerminalInput, TextOutput } from '../types/cli.types.ts';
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
 * Handles one keystroke byte.
 *
 * @param byte - The byte.
 * @returns True when input is complete.
 * @throws To abort input (cancel, too long).
 */
type ByteHandler = (byte: number) => boolean;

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
 * Checks that the input stream is an interactive terminal that supports raw mode.
 *
 * @param terminal - Input stream.
 * @param label - What is being entered.
 * @returns The raw-mode switch.
 * @throws If the stream is not a TTY.
 */
function requireRawMode(terminal: TerminalInput, label: string): (mode: boolean) => unknown {
  const { setRawMode } = terminal;
  if (terminal.isTTY !== true || setRawMode === undefined) {
    throw new Error(`${label} must be entered on an interactive terminal`);
  }
  return setRawMode.bind(terminal);
}

/**
 * Writes the prompt and reads raw keystrokes until the handler reports completion or throws. Raw mode is restored,
 * the listener removed, the stream paused and a newline written on every path; every incoming chunk is zeroed once
 * handled, and bytes arriving after completion are ignored.
 *
 * @param terminal - Input stream.
 * @param output - Where the prompt goes.
 * @param request - Prompt and label.
 * @param onByte - Keystroke handler.
 * @throws If the stream is not a TTY, or whatever the handler throws.
 */
async function collectKeystrokes(
  terminal: TerminalInput,
  output: TextOutput,
  request: InputRequest,
  onByte: ByteHandler,
): Promise<void> {
  const setRawMode = requireRawMode(terminal, request.label);
  let finished = false;
  const { promise: done, resolve, reject } = Promise.withResolvers<void>();
  /**
   * Feeds a chunk to the handler, then zeroes it.
   *
   * @param chunk - Bytes typed.
   */
  function onData(chunk: Buffer): void {
    try {
      if (!finished && chunk.some((byte) => onByte(byte))) {
        finished = true;
        resolve();
      }
    } catch (error) {
      finished = true;
      reject(error);
    } finally {
      chunk.fill(0);
    }
  }
  output.write(request.prompt);
  setRawMode(true);
  try {
    terminal.on('data', onData);
    terminal.resume();
    await done;
  } finally {
    terminal.removeListener('data', onData);
    setRawMode(false);
    terminal.pause();
    output.write('\n');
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
 * Reads secret input (the PIN) from the raw terminal into a fixed buffer, echoing nothing.
 * The input is never turned into a string, nor trimmed. The working buffer is zeroed on every path.
 *
 * @param terminal - Input stream (must be a TTY).
 * @param output - Where the prompt goes (stderr).
 * @param request - Prompt, label and maximum length.
 * @returns A right-sized copy of the bytes typed; the caller must zero it.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 * @throws If stdin is not a TTY or the input exceeds `maxBytes`.
 */
export async function readMaskedInput(
  terminal: TerminalInput,
  output: TextOutput,
  request: MaskedInputRequest,
): Promise<Buffer> {
  const { label, maxBytes } = request;
  const working = Buffer.alloc(maxBytes);
  let length = 0;
  try {
    await collectKeystrokes(terminal, output, request, (byte) => {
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
 * Reads a short visible answer (a number, `y`, `sign`) from the raw terminal, echoing printable ASCII.
 * Other control and non-ASCII bytes are ignored.
 *
 * @param terminal - Input stream (must be a TTY).
 * @param output - Where the prompt and echo go (stderr).
 * @param request - Prompt and label.
 * @returns The line typed.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 * @throws If stdin is not a TTY or the answer exceeds {@link MAX_VISIBLE_INPUT_LENGTH} characters.
 */
export async function readVisibleLine(
  terminal: TerminalInput,
  output: TextOutput,
  request: InputRequest,
): Promise<string> {
  const { label } = request;
  let line = '';
  await collectKeystrokes(terminal, output, request, (byte) => {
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

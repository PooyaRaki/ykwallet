import { painterFor } from '#src/core/terminal/painter.ts';
import { EMOJI } from '#src/core/terminal/style.constants.ts';
import type { RawTerminal } from '#src/core/terminal/raw-terminal.ts';
import { PRINTABLE_ASCII } from '#src/shared/text/printable.constants.ts';
import { TERMINAL_MESSAGES } from '#src/core/terminal/terminal.messages.ts';
import { EntryRefusedError } from '#src/core/terminal/entry-refused-error.ts';
import { InvalidAnswerError } from '#src/core/terminal/invalid-answer-error.ts';
import { InputCancelledError } from '#src/core/terminal/input-cancelled-error.ts';
import { KEY, UTF8, OVERFLOW_ECHO, ERASE_CHARACTER } from '#src/core/terminal/terminal.constants.ts';
import type {
  TextOutput,
  VisibleLineState,
  MaskedInputRequest,
  VisibleInputRequest,
} from '#src/core/terminal/terminal.types.ts';

/**
 * Styles a prompt for the screen: its emoji in front, the prompt colour when the output shows colour.
 *
 * @param {string} prompt - The prompt text, ending with `: `.
 * @param {string} emoji - What kind of answer it asks for.
 * @param {TextOutput} output - Where the prompt is written; decides whether it is coloured.
 *
 * @returns {string} The prompt to write.
 */
function styledPrompt(prompt: string, emoji: string, output: TextOutput): string {
  return painterFor(output)(`${emoji} ${prompt}`, 'prompt');
}

/**
 * Checks for Enter (CR or LF).
 *
 * @param {number} byte - The byte typed.
 *
 * @returns {boolean} `true` for CR or LF.
 */
function isEnter(byte: number): boolean {
  return byte === KEY.CARRIAGE_RETURN || byte === KEY.LINE_FEED;
}

/**
 * Checks for backspace (DEL or BS).
 *
 * @param {number} byte - The byte typed.
 *
 * @returns {boolean} `true` for DEL or BS.
 */
function isBackspace(byte: number): boolean {
  return byte === KEY.DELETE || byte === KEY.BACKSPACE;
}

/**
 * Stops the prompt on Ctrl+C or Ctrl+D, which cancel any prompt.
 *
 * @param {number} byte - The byte typed.
 * @param {string} label - The prompt's name, used in the error message.
 *
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
function assertNotCancelled(byte: number, label: string): void {
  if (byte === KEY.CTRL_C || byte === KEY.CTRL_D) {
    throw new InputCancelledError(TERMINAL_MESSAGES.cancelled(label));
  }
}

/**
 * Stops a masked entry on a control key (Tab, Esc, an arrow, Ctrl+U, ...), which a terminal user means as editing,
 * not as part of the secret. Refusing it keeps a stray key from turning a right PIN into a wrong one that costs a try.
 *
 * @param {number} byte - The byte typed, after Enter, backspace and the cancel keys were handled.
 * @param {string} label - The prompt's name, used in the error message.
 *
 * @throws {EntryRefusedError} If the byte is a C0 control character.
 */
function assertNotControlKey(byte: number, label: string): void {
  if (byte < PRINTABLE_ASCII.FIRST) {
    throw new EntryRefusedError(TERMINAL_MESSAGES.controlKey(label));
  }
}

/**
 * Drops the last UTF-8 character from a buffer: trailing continuation bytes plus their lead byte.
 *
 * @param {Buffer} buffer - Working buffer (the removed bytes are zeroed).
 * @param {number} length - Number of bytes in use.
 *
 * @returns {number} The new length.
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
 * Handles backspace on a visible prompt: removes an extra character first, then the last kept one.
 *
 * @param {VisibleLineState} state - The prompt state; updated in place.
 * @param {TextOutput} output - Where the erase sequence is echoed.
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
 * Adds a printable character to a visible prompt: kept and echoed in clear while the text stays a prefix of an
 * accepted answer; otherwise counted and echoed as `*`.
 *
 * @param {VisibleLineState} state - The prompt state; updated in place.
 * @param {string} character - The printable ASCII character typed.
 * @param {readonly string[]} validAnswers - The answers the prompt accepts.
 * @param {TextOutput} output - Where the character (or `*`) is echoed.
 */
function appendVisible(
  state: VisibleLineState,
  character: string,
  validAnswers: readonly string[],
  output: TextOutput,
): void {
  const candidate = `${state.line}${character}`;
  if (state.overflow === 0 && validAnswers.some((answer) => answer.startsWith(candidate))) {
    state.line = candidate;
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
 * @param {RawTerminal} terminal - The terminal in raw mode.
 * @param {TextOutput} output - Where the prompt is written.
 * @param {MaskedInputRequest} request - The prompt, its label and the maximum input length in bytes.
 *
 * @returns {Promise<Buffer>} A right-sized copy of the bytes typed; the caller must zero it.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 * @throws {EntryRefusedError} If the input exceeds `maxBytes`.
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
    await terminal.read(output, styledPrompt(request.prompt, EMOJI.secret, output), (byte) => {
      assertNotCancelled(byte, label);
      if (isEnter(byte)) {
        return true;
      }
      if (isBackspace(byte)) {
        length = removeLastCharacter(working, length);
        return false;
      }
      assertNotControlKey(byte, label);
      if (length < maxBytes) {
        working[length] = byte;
        length += 1;
      } else {
        throw new EntryRefusedError(TERMINAL_MESSAGES.tooLong(label, maxBytes));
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
 * A character is echoed in clear only if the text so far, including it, is a prefix of an accepted answer. Every
 * other character is echoed as `*` and not kept (backspace removes those first), and Enter then rejects the answer.
 * So a PIN typed here by mistake shows only `*` unless it starts like an accepted answer.
 *
 * @param {RawTerminal} terminal - The terminal in raw mode.
 * @param {TextOutput} output - Where the prompt and the echo are written.
 * @param {VisibleInputRequest} request - The prompt, its label and the accepted answers.
 *
 * @returns {Promise<string>} The line typed: a prefix of an accepted answer (possibly empty, or the whole answer).
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 * @throws {InvalidAnswerError} If a character left the accepted answers.
 */
export async function readVisibleLine(
  terminal: RawTerminal,
  output: TextOutput,
  request: VisibleInputRequest,
): Promise<string> {
  const { label, validAnswers } = request;
  const state: VisibleLineState = { line: '', overflow: 0 };
  await terminal.read(output, styledPrompt(request.prompt, EMOJI.answer, output), (byte) => {
    assertNotCancelled(byte, label);
    if (isEnter(byte)) {
      return true;
    }
    if (isBackspace(byte)) {
      eraseVisible(state, output);
    } else if (byte >= PRINTABLE_ASCII.FIRST && byte <= PRINTABLE_ASCII.LAST) {
      appendVisible(state, String.fromCharCode(byte), validAnswers, output);
    }
    return false;
  });
  if (state.overflow > 0) {
    throw new InvalidAnswerError(TERMINAL_MESSAGES.invalidAnswer(label));
  }
  return state.line;
}

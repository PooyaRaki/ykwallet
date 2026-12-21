import { painterFor } from '#src/core/terminal/painter.ts';
import { PRINTABLE_ASCII } from '#src/shared/text/text.constants.ts';
import type { RawTerminal } from '#src/core/terminal/raw-terminal.ts';
import { TERMINAL_MESSAGES } from '#src/core/terminal/terminal.messages.ts';
import { EntryRefusedError } from '#src/core/terminal/entry-refused-error.ts';
import { InvalidAnswerError } from '#src/core/terminal/invalid-answer-error.ts';
import { InputCancelledError } from '#src/core/terminal/input-cancelled-error.ts';
import {
  KEY,
  UTF8,
  ARROW,
  EMOJI,
  MASK_ECHO,
  ECHO_ELLIPSIS,
  SEQUENCE_FINAL,
  ERASE_CHARACTER,
} from '#src/core/terminal/terminal.constants.ts';
import type {
  TextOutput,
  InputRequest,
  NavigationKey,
  TextInputRequest,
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
    output.write(MASK_ECHO);
  }
}

/**
 * What the echo of a text entry shows.
 *
 * @param {string} line - The text typed so far.
 * @param {number | undefined} limit - The most characters echoed; `undefined` echoes all.
 *
 * @returns {string} The line, or its first `limit` characters and `…`.
 */
function echoed(line: string, limit: number | undefined): string {
  return limit === undefined || line.length <= limit ? line : `${line.slice(0, limit)}${ECHO_ELLIPSIS}`;
}

/**
 * Updates the echo of a text entry: erases what changed, then writes the new end.
 *
 * @param {TextOutput} output - Where the echo is written.
 * @param {string} before - The text before the key.
 * @param {string} after - The text after the key.
 * @param {number | undefined} limit - The most characters echoed; `undefined` echoes all.
 */
function echoChange(output: TextOutput, before: string, after: string, limit: number | undefined): void {
  const old = echoed(before, limit);
  const next = echoed(after, limit);
  let same = 0;
  while (same < old.length && old[same] === next[same]) {
    same += 1;
  }
  const change = `${ERASE_CHARACTER.repeat(old.length - same)}${next.slice(same)}`;
  if (change !== '') {
    output.write(change);
  }
}

/**
 * Follows a key's escape sequence (an arrow, Home, a function key) through a text entry, so none of its bytes are taken
 * as typed text: ESC, then `[` or `O`, then parameters, then a final byte.
 *
 * @param {number} byte - The byte typed.
 * @param {number} depth - How far into a sequence the input is: 0 outside one, 1 after ESC, 2 after `[` or `O`.
 *
 * @returns {number} The depth after this byte, or -1 when the byte is not part of a sequence.
 */
function escapeDepth(byte: number, depth: number): number {
  const introducers: readonly number[] = ARROW.INTRODUCERS;
  if (depth === 0) {
    return byte === ARROW.ESCAPE ? 1 : -1;
  }
  if (depth === 1) {
    return introducers.includes(byte) ? 2 : 0;
  }
  return byte >= SEQUENCE_FINAL.FIRST && byte <= SEQUENCE_FINAL.LAST ? 0 : 2;
}

/**
 * Appends one byte of secret input to the working buffer.
 *
 * @param {Buffer} working - The fixed buffer the input is typed into.
 * @param {number} length - How many bytes it holds so far.
 * @param {number} byte - The byte typed.
 * @param {string} label - What is being entered, for the error.
 *
 * @returns {number} The new length.
 * @throws {EntryRefusedError} If the buffer is full.
 */
function appendSecretByte(working: Buffer, length: number, byte: number, label: string): number {
  if (length >= working.length) {
    throw new EntryRefusedError(TERMINAL_MESSAGES.tooLong(label, working.length));
  }
  working[length] = byte;
  return length + 1;
}

/**
 * Applies one keystroke to secret input: backspace removes the last character, any other byte is appended. Once the
 * buffer is full, a prompt that shows the length ignores the byte, as the user sees that no `*` was added.
 *
 * @param {Buffer} working - The fixed buffer the input is typed into.
 * @param {number} length - How many bytes it holds so far.
 * @param {number} byte - The byte typed.
 * @param {MaskedInputRequest} request - What is being entered, and whether its length is shown.
 *
 * @returns {number} The new length.
 * @throws {EntryRefusedError} If the byte is a control key, or the buffer of a prompt that shows nothing is full.
 */
function editSecret(working: Buffer, length: number, byte: number, request: MaskedInputRequest): number {
  if (isBackspace(byte)) {
    return removeLastCharacter(working, length);
  }
  assertNotControlKey(byte, request.label);
  if (request.showsLength === true && length === working.length) {
    return length;
  }
  return appendSecretByte(working, length, byte, request.label);
}

/**
 * Counts the characters of secret input without decoding it: every byte that does not continue a UTF-8 character.
 *
 * @param {Buffer} working - The buffer the input is typed into.
 * @param {number} length - How many bytes it holds.
 *
 * @returns {number} The number of characters.
 */
function countCharacters(working: Buffer, length: number): number {
  let count = 0;
  for (let index = 0; index < length; index += 1) {
    count += ((working[index] ?? 0) & UTF8.TOP_BITS_MASK) === UTF8.CONTINUATION ? 0 : 1;
  }
  return count;
}

/**
 * Updates the echo of a masked entry after one keystroke, which adds or removes at most one character.
 *
 * @param {TextOutput} output - Where the echo is written.
 * @param {number} before - The number of characters before the keystroke.
 * @param {number} after - The number of characters after it.
 */
function echoMask(output: TextOutput, before: number, after: number): void {
  if (after > before) {
    output.write(MASK_ECHO);
  } else if (after < before) {
    output.write(ERASE_CHARACTER);
  }
}

/**
 * Applies one keystroke to a line of free text and echoes the change: backspace removes the last character, printable
 * ASCII is appended, and anything else is ignored.
 *
 * @param {string} line - The line so far.
 * @param {number} byte - The byte typed.
 * @param {TextInputRequest} request - The label, the most characters accepted and the echo limit.
 * @param {TextOutput} output - Where the echo is written.
 *
 * @returns {string} The line after the keystroke.
 * @throws {EntryRefusedError} If a character would make the line longer than `maxLength`.
 */
function editTextLine(line: string, byte: number, request: TextInputRequest, output: TextOutput): string {
  let edited = line;
  if (isBackspace(byte)) {
    edited = line.slice(0, -1);
  } else if (byte >= PRINTABLE_ASCII.FIRST && byte <= PRINTABLE_ASCII.LAST) {
    if (line.length === request.maxLength) {
      throw new EntryRefusedError(TERMINAL_MESSAGES.tooManyCharacters(request.label, request.maxLength));
    }
    edited = line + String.fromCharCode(byte);
  }
  echoChange(output, line, edited, request.echoLimit);
  return edited;
}

/**
 * Reads secret input (the PIN) from the raw terminal into a fixed buffer, echoing nothing, or one `*` per character
 * when the request says `showsLength`. Keystrokes typed before the prompt is written are discarded. The input is never
 * turned into a string, nor trimmed. The working buffer is zeroed on every path.
 *
 * @param {RawTerminal} terminal - The terminal in raw mode.
 * @param {TextOutput} output - Where the prompt is written.
 * @param {MaskedInputRequest} request - The prompt, its label, the maximum input length in bytes and the echo.
 *
 * @returns {Promise<Buffer>} A right-sized copy of the bytes typed; the caller must zero it.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 * @throws {EntryRefusedError} On a control key, or if the input exceeds `maxBytes` and its length is not shown.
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
      const before = countCharacters(working, length);
      length = editSecret(working, length, byte, request);
      if (request.showsLength === true) {
        echoMask(output, before, countCharacters(working, length));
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

/**
 * Reads a line of free text (a URL, an address, hex data) from the raw terminal, echoing printable ASCII. Other
 * control and non-ASCII bytes, and the escape sequences of keys such as the arrows, are ignored, and backspace removes
 * the last character. Keystrokes typed before the
 * prompt is written are discarded. Never use it for a secret: what is typed shows in clear.
 *
 * @param {RawTerminal} terminal - The terminal in raw mode.
 * @param {TextOutput} output - Where the prompt and the echo are written.
 * @param {TextInputRequest} request - The prompt, its label and the most characters accepted.
 *
 * @returns {Promise<string>} The line typed, possibly empty.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 * @throws {EntryRefusedError} If the line grows longer than `maxLength`.
 */
export async function readTextLine(
  terminal: RawTerminal,
  output: TextOutput,
  request: TextInputRequest,
): Promise<string> {
  const { label } = request;
  let line = '';
  let depth = 0;
  await terminal.read(output, styledPrompt(request.prompt, EMOJI.answer, output), (byte) => {
    assertNotCancelled(byte, label);
    const next = escapeDepth(byte, depth);
    if (next !== -1) {
      depth = next;
      return false;
    }
    if (isEnter(byte)) {
      return true;
    }
    line = editTextLine(line, byte, request, output);
    return false;
  });
  return line;
}

/**
 * Reads one navigation key: the up or down arrow, or Enter. Every other key is ignored, so a stray letter does nothing.
 *
 * @param {RawTerminal} terminal - The terminal in raw mode.
 * @param {TextOutput} output - Where the prompt is written.
 * @param {InputRequest} request - The prompt (which names the keys) and its label.
 *
 * @returns {Promise<NavigationKey>} Which key was pressed.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
export async function readNavigationKey(
  terminal: RawTerminal,
  output: TextOutput,
  request: InputRequest,
): Promise<NavigationKey> {
  let key: NavigationKey = 'select';
  // How far into an arrow key's sequence (ESC, then `[` or `O`, then the final byte) the input is.
  let sequence = 0;
  const introducers: readonly number[] = ARROW.INTRODUCERS;
  await terminal.read(
    output,
    styledPrompt(request.prompt, EMOJI.answer, output),
    (byte) => {
      assertNotCancelled(byte, request.label);
      if (sequence === 2 && (byte === ARROW.UP || byte === ARROW.DOWN)) {
        key = byte === ARROW.UP ? 'up' : 'down';
        return true;
      }
      sequence = sequence === 1 && introducers.includes(byte) ? 2 : Number(byte === ARROW.ESCAPE);
      return sequence === 0 && isEnter(byte);
    },
    { keepTypeAhead: true },
  );
  return key;
}

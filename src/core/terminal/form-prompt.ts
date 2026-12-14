// Asks for several values: one field after another, or as a form the user moves through with the arrow keys.
import { writeLine } from '#src/core/terminal/painter.ts';
import { FormScreen } from '#src/core/terminal/form-screen.ts';
import { TERMINAL_MESSAGES } from '#src/core/terminal/terminal.messages.ts';
import { readTextLine, readNavigationKey } from '#src/core/terminal/tty-input.ts';
import { EMOJI, CURSOR, SHOWN_VALUE_START, MAX_SHOWN_VALUE_LENGTH } from '#src/core/terminal/terminal.constants.ts';
import type {
  PromptIo,
  FormField,
  FormState,
  TerminalIo,
  TextOutput,
  FormRequest,
  NavigationKey,
} from '#src/core/terminal/terminal.types.ts';

/**
 * Shortens a value too long to show whole.
 *
 * @param {string} value - The value.
 *
 * @returns {string} The value, or its start and its length.
 */
function shown(value: string): string {
  return value.length <= MAX_SHOWN_VALUE_LENGTH
    ? value
    : TERMINAL_MESSAGES.shortened(value.slice(0, SHOWN_VALUE_START), value.length);
}

/**
 * Checks a value against its field.
 *
 * @param {FormField} field - The field.
 * @param {string | undefined} value - The value; `undefined` when the field was left empty without a fallback.
 *
 * @returns {string | undefined} Why the value is refused, naming the field, or `undefined` when it is accepted.
 */
function refusal(field: FormField, value: string | undefined): string | undefined {
  if (value === undefined) {
    return TERMINAL_MESSAGES.required(field.label);
  }
  const reason = field.check(value);
  return reason === undefined ? undefined : TERMINAL_MESSAGES.refusedValue(field.label, reason);
}

/**
 * Asks for one field until it gets a value the field accepts. Enter on an empty answer takes the fallback.
 *
 * @param {FormField} field - The field.
 * @param {PromptIo} io - The terminal and where prompts and warnings go.
 * @param {string | undefined} fallback - The value Enter takes: the default, or the current value in a form.
 *
 * @returns {Promise<string>} The accepted value.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 * @throws {EntryRefusedError} If the answer is longer than the field's limit.
 */
async function askField(field: FormField, io: PromptIo, fallback: string | undefined): Promise<string> {
  const typed = await readTextLine(io.terminal, io.stderr, {
    prompt: TERMINAL_MESSAGES.fieldPrompt(
      field.label,
      field.hint,
      fallback === undefined ? undefined : shown(fallback),
    ),
    label: field.label,
    maxLength: field.maxLength,
    echoLimit: MAX_SHOWN_VALUE_LENGTH,
  });
  const value = typed === '' ? fallback : typed;
  const problem = refusal(field, value);
  if (value !== undefined && problem === undefined) {
    return value;
  }
  writeLine(io.stderr, `${EMOJI.alert} ${problem}`, 'warning');
  return await askField(field, io, fallback);
}

/**
 * Draws the notice under a form, once: it is dropped after it is shown.
 *
 * @param {FormState} state - The form; its notice is cleared.
 * @param {TextOutput} output - Where the notice is drawn.
 */
function drawNotice(state: FormState, output: TextOutput): void {
  if (state.notice !== undefined) {
    writeLine(output, `${EMOJI.alert} ${state.notice}`, 'warning');
    state.notice = undefined;
  }
}

/**
 * Finishes a form when every field has a value; otherwise sets a notice naming the fields still missing.
 *
 * @param {FormState} state - The form; its notice is set when a field is missing.
 *
 * @returns {Record<string, string> | undefined} Each field's value, by key; `undefined` while a field is missing.
 */
function finishForm(state: FormState): Record<string, string> | undefined {
  const missing = state.fields.filter((each) => !state.values.has(each.key)).map((each) => each.label);
  if (missing.length === 0) {
    return Object.fromEntries(state.values);
  }
  state.notice = TERMINAL_MESSAGES.formIncomplete(missing);
  return undefined;
}

/**
 * Draws a form: the title, each field with its value, the finishing row, the selected row marked, then the notice.
 *
 * @param {FormState} state - The fields, the values, the selected row and the notice (dropped once shown).
 * @param {FormRequest} request - The title and the finishing row.
 * @param {TextOutput} output - Where the form is drawn.
 */
function drawForm(state: FormState, request: FormRequest, output: TextOutput): void {
  const width = Math.max(...state.fields.map((field) => field.label.length));
  writeLine(output, request.title, 'heading');
  for (const [index, field] of state.fields.entries()) {
    const value = state.values.get(field.key);
    const text = `${field.label.padEnd(width)}  ${value === undefined ? TERMINAL_MESSAGES.unset : shown(value)}`;
    const isSelected = index === state.selected;
    writeLine(output, `${isSelected ? CURSOR.marker : ' '} ${text}`, isSelected ? 'value' : 'muted');
  }
  const isDone = state.selected === state.fields.length;
  writeLine(output, `${isDone ? CURSOR.marker : ' '} ${request.done}`, isDone ? 'success' : 'muted');
  drawNotice(state, output);
}

/**
 * Acts on a key in a form: moves the selection, edits the selected field, or finishes.
 *
 * @param {NavigationKey} key - The key pressed.
 * @param {FormState} state - The form; updated in place.
 * @param {PromptIo} io - The terminal and where the field prompt goes.
 *
 * @returns {Promise<Record<string, string> | undefined>} Each field's value once the form is finished; `undefined`
 * while it goes on.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
async function applyKey(
  key: NavigationKey,
  state: FormState,
  io: PromptIo,
): Promise<Record<string, string> | undefined> {
  if (key !== 'select') {
    state.selected = Math.min(Math.max(state.selected + (key === 'up' ? -1 : 1), 0), state.fields.length);
    return undefined;
  }
  const field = state.fields[state.selected];
  if (field !== undefined) {
    state.values.set(field.key, await askField(field, io, state.values.get(field.key)));
    return undefined;
  }
  return finishForm(state);
}

/**
 * Asks for each field in turn.
 *
 * @param {readonly FormField[]} fields - The fields, in the order to ask them.
 * @param {PromptIo} io - The terminal and where prompts go.
 *
 * @returns {Promise<Record<string, string>>} Each field's value, by key.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 * @throws {EntryRefusedError} If an answer is longer than its field's limit.
 */
export async function askFieldByField(fields: readonly FormField[], io: PromptIo): Promise<Record<string, string>> {
  const values: Record<string, string> = {};
  for (const field of fields) {
    values[field.key] = await askField(field, io, field.defaultValue);
  }
  return values;
}

/**
 * Shows the fields as a form the user moves through with the arrow keys; Enter edits the selected field (Enter on an
 * empty answer keeps its value), and Enter on the last row finishes once every field has a value. On a terminal of
 * known width the form is drawn again in place after each key.
 *
 * @param {readonly FormField[]} fields - The fields, in the order shown; they start with their defaults.
 * @param {FormRequest} request - The title and the finishing row.
 * @param {TerminalIo} io - The terminal and stderr.
 *
 * @returns {Promise<Record<string, string>>} Each field's value, by key.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 * @throws {EntryRefusedError} If an answer is longer than its field's limit.
 */
export async function editForm(
  fields: readonly FormField[],
  request: FormRequest,
  io: TerminalIo,
): Promise<Record<string, string>> {
  const defaults = fields.flatMap((field) =>
    field.defaultValue === undefined ? [] : [[field.key, field.defaultValue] as const],
  );
  const state: FormState = { fields, values: new Map(defaults), selected: 0, notice: undefined };
  const screen = new FormScreen(io.stderr);
  let result: Record<string, string> | undefined;
  while (result === undefined) {
    drawForm(state, request, screen.output);
    const key = await readNavigationKey(io.terminal, screen.output, {
      prompt: TERMINAL_MESSAGES.formKeys,
      label: request.title,
    });
    result = await applyKey(key, state, { terminal: io.terminal, stderr: screen.output });
    screen.clear();
  }
  return result;
}

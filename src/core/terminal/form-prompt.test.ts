import { faker } from '@faker-js/faker';
import { expect, describe, test as it } from 'vitest';
import { visiblePrompt } from '#src/testing/screen-text.ts';
import { FakeTerminal } from '#src/testing/fake-terminal.ts';
import { RawTerminal } from '#src/core/terminal/raw-terminal.ts';
import type { FormField } from '#src/core/terminal/terminal.types.ts';
import { TERMINAL_MESSAGES } from '#src/core/terminal/terminal.messages.ts';
import { editForm, askFieldByField } from '#src/core/terminal/form-prompt.ts';
import { InputCancelledError } from '#src/core/terminal/input-cancelled-error.ts';
import { CURSOR, SHOWN_VALUE_START, MAX_SHOWN_VALUE_LENGTH } from '#src/core/terminal/terminal.constants.ts';

const DOWN = '\u001b[B';
const UP = '\u001b[A';
const DIGITS = /^\d+$/u;
const reason = faker.lorem.words(3);
const fallback = faker.lorem.word();
const request = { title: faker.lorem.words(2), done: faker.lorem.words(2) };

const countLabel = faker.lorem.word({ length: { min: 3, max: 8 } });
const nameLabel = `${faker.lorem.word({ length: { min: 3, max: 8 } })}${faker.string.alpha(2)}`;
const labelWidth = Math.max(countLabel.length, nameLabel.length);

/** A required field of digits, and an optional one with a default. */
const fields: readonly FormField[] = [
  {
    key: 'count',
    label: countLabel,
    hint: faker.lorem.word(),
    defaultValue: undefined,
    maxLength: faker.number.int({ min: 4, max: 12 }),
    check: (value: string): string | undefined => (DIGITS.test(value) ? undefined : reason),
  },
  {
    key: 'name',
    label: nameLabel,
    hint: faker.lorem.word(),
    defaultValue: fallback,
    maxLength: faker.number.int({ min: 40, max: 80 }),
    check: () => undefined,
  },
];

/**
 * Opens a raw terminal on a fake whose user answers each prompt with the next keys.
 *
 * @param {readonly string[]} answers - The keys typed at each prompt, in order.
 *
 * @returns {{ terminal: FakeTerminal; io: { terminal: RawTerminal; stderr: FakeTerminal['screen'] } }} The fake, and
 * the prompts' terminal and output.
 */
function answering(answers: readonly string[]): {
  terminal: FakeTerminal;
  io: { terminal: RawTerminal; stderr: FakeTerminal['screen'] };
} {
  const terminal = new FakeTerminal();
  for (const keys of answers) {
    terminal.willType(keys);
  }
  const raw = RawTerminal.open(terminal, { onInterrupt: () => undefined, drainMs: 0 });
  return { terminal, io: { terminal: raw, stderr: terminal.screen } };
}

describe('askFieldByField', () => {
  it('asks each field in turn, takes the default on Enter, and asks again after a refused value', async () => {
    const count = String(faker.number.int({ min: 0, max: 9999 }));
    const { terminal, io } = answering([
      `${faker.string.alpha({ length: { min: 1, max: 4 } })}\r`,
      '\r',
      `${count}\r`,
      '\r',
    ]);
    expect(await askFieldByField(fields, io)).toStrictEqual({ count, name: fallback });
    expect(terminal.screen.text).toContain(TERMINAL_MESSAGES.refusedValue(countLabel, reason));
    expect(terminal.screen.text).toContain(TERMINAL_MESSAGES.required(countLabel));
    expect(terminal.screen.text).toContain(
      visiblePrompt(TERMINAL_MESSAGES.fieldPrompt(nameLabel, fields[1]?.hint ?? '', fallback)),
    );
  });

  it('shortens a long fallback in the prompt', async () => {
    const long = faker.string.alpha({ length: { min: MAX_SHOWN_VALUE_LENGTH + 1, max: 200 } });
    const field = {
      ...fields[1],
      key: 'name',
      label: nameLabel,
      hint: '',
      maxLength: long.length,
      check: () => undefined,
      defaultValue: long,
    };
    const { terminal, io } = answering(['\r']);
    expect(await askFieldByField([field], io)).toStrictEqual({ name: long });
    expect(terminal.screen.text).toContain(TERMINAL_MESSAGES.shortened(long.slice(0, SHOWN_VALUE_START), long.length));
  });

  it('stops on Ctrl+C', async () => {
    const { io } = answering(['\u0003']);
    await expect(askFieldByField(fields, io)).rejects.toBeInstanceOf(InputCancelledError);
  });
});

describe('editForm', () => {
  it('moves with the arrows, edits the selected field, and finishes on the last row', async () => {
    const count = String(faker.number.int({ min: 0, max: 9999 }));
    const name = faker.lorem.word();
    const keys = [UP, '\r', `${count}\r`, DOWN, '\r', `${name}\r`, DOWN, DOWN, '\r'];
    const { terminal, io } = answering(keys);
    expect(await editForm(fields, request, io)).toStrictEqual({ count, name });
    expect(terminal.screen.text).toContain(`› ${countLabel.padEnd(labelWidth)}  ${TERMINAL_MESSAGES.unset}\n`);
    expect(terminal.screen.text).toContain(`  ${nameLabel.padEnd(labelWidth)}  ${fallback}\n`);
    expect(terminal.screen.text).toContain(`› ${request.done}\n`);
  });

  it('keeps a value on Enter, and refuses to finish while a required field is empty', async () => {
    const count = String(faker.number.int({ min: 0, max: 9999 }));
    const keys = [DOWN, DOWN, '\r', '\u001bOA', '\r', '\r', UP, '\r', `${count}\r`, DOWN, DOWN, '\r'];
    const { terminal, io } = answering(keys);
    expect(await editForm(fields, request, io)).toStrictEqual({ count, name: fallback });
    expect(terminal.screen.text).toContain(TERMINAL_MESSAGES.formIncomplete([countLabel]));
  });

  it('takes every arrow of a fast burst that arrives in one chunk', async () => {
    const count = String(faker.number.int({ min: 0, max: 9999 }));
    const { io } = answering([UP, '\r', `${count}\r`, `${DOWN}${DOWN}\r`]);
    expect(await editForm(fields, request, io)).toStrictEqual({ count, name: fallback });
  });

  it('draws itself again in place on a terminal of known width', async () => {
    const { terminal, io } = answering([`x${DOWN}`, '\r', `x\u007f${faker.number.int({ max: 9 })}\r`, '\u0003']);
    terminal.screen.columns = faker.number.int({ min: 80, max: 200 });
    await expect(editForm(fields, request, io)).rejects.toBeInstanceOf(InputCancelledError);
    // The title, two fields, the finishing row and the key prompt: five rows to go back up.
    expect(terminal.screen.text).toContain('\u001b[5A\r\u001b[J');
    // Then the field prompt too, whose erased character takes no room.
    expect(terminal.screen.text).toContain('\u001b[6A\r\u001b[J');
  });

  it('draws itself below the last drawing when that one no longer fits the terminal', async () => {
    const { terminal, io } = answering([DOWN, '\u0003']);
    terminal.screen.columns = faker.number.int({ min: 80, max: 200 });
    // The title, two fields, the finishing row and the key prompt take five rows.
    terminal.screen.rows = faker.number.int({ min: 1, max: 5 });
    await expect(editForm(fields, request, io)).rejects.toBeInstanceOf(InputCancelledError);
    expect(terminal.screen.text).not.toContain(CURSOR.clearBelow);
  });
});

import { faker } from '@faker-js/faker';
import { expect, describe, test as it } from 'vitest';
import { FakeTerminal } from '#src/testing/fake-terminal.ts';
import { RawTerminal } from '#src/core/terminal/raw-terminal.ts';
import { ECHO_ELLIPSIS } from '#src/core/terminal/terminal.constants.ts';
import { TERMINAL_MESSAGES } from '#src/core/terminal/terminal.messages.ts';
import { EntryRefusedError } from '#src/core/terminal/entry-refused-error.ts';
import { InputCancelledError } from '#src/core/terminal/input-cancelled-error.ts';
import { readTextLine, readNavigationKey } from '#src/core/terminal/tty-input.ts';

const text = { prompt: 'URL: ', label: 'URL', maxLength: 12 } as const;
const keys = { prompt: 'Move: ', label: 'Form' } as const;

/**
 * Opens a raw terminal on a fake whose user types the given chunks at the first prompt.
 *
 * @param {...string} chunks - The keystrokes.
 *
 * @returns {{ terminal: FakeTerminal; raw: RawTerminal }} The fake and the raw terminal on it.
 */
function typing(...chunks: string[]): { terminal: FakeTerminal; raw: RawTerminal } {
  const terminal = new FakeTerminal().willType(...chunks);
  return { terminal, raw: RawTerminal.open(terminal, { onInterrupt: () => undefined, drainMs: 0 }) };
}

describe('readTextLine', () => {
  it('echoes printable ASCII, applies backspace, and ignores other bytes', async () => {
    const word = faker.string.alpha(6);
    const { terminal, raw } = typing(`${word}x\u007f\u0009é\r`);
    expect(await readTextLine(raw, terminal.screen, text)).toBe(word);
    expect(terminal.screen.text).toContain(`${word}x\b \b\n`);
  });

  it('ignores the escape sequences of the arrow and other keys', async () => {
    const word = faker.string.alpha(6);
    const { terminal, raw } = typing(`\u001b[B${word}\u001bOD\u001b[1;5C\u001bx\r`);
    expect(await readTextLine(raw, terminal.screen, text)).toBe(word);
  });

  it('echoes no more than its echo limit, marking the rest with an ellipsis', async () => {
    const echoLimit = faker.number.int({ min: 3, max: 6 });
    const word = faker.string.alpha(echoLimit + 2);
    const { raw, terminal } = typing(`${word}\u007f\u007f\u007f\r`);
    expect(await readTextLine(raw, terminal.screen, { ...text, echoLimit })).toBe(word.slice(0, echoLimit - 1));
    expect(terminal.screen.text).toContain(`${word.slice(0, echoLimit)}${ECHO_ELLIPSIS}${'\b \b'.repeat(2)}\n`);
  });

  it('ignores backspace on an empty line', async () => {
    const { raw, terminal } = typing('\u007f\r');
    expect(await readTextLine(raw, terminal.screen, text)).toBe('');
  });

  it('refuses a line longer than its limit', async () => {
    const { raw, terminal } = typing(`${faker.string.alpha(13)}\r`);
    const failure = readTextLine(raw, terminal.screen, text);
    await expect(failure).rejects.toBeInstanceOf(EntryRefusedError);
    await expect(failure).rejects.toThrow(TERMINAL_MESSAGES.tooManyCharacters('URL', 12));
  });

  it('stops on Ctrl+D', async () => {
    const { raw, terminal } = typing('\u0004');
    await expect(readTextLine(raw, terminal.screen, text)).rejects.toBeInstanceOf(InputCancelledError);
  });
});

describe('readNavigationKey', () => {
  it.each([
    ['the up arrow', '\u001b[A', 'up'],
    ['the down arrow in application mode', '\u001bOB', 'down'],
    ['Enter after ignored letters and a broken sequence', `${faker.string.alpha(3)}\u001bX\u001b[C\r`, 'select'],
  ])('reads %s', async (_name, typed, key) => {
    const { raw, terminal } = typing(typed);
    expect(await readNavigationKey(raw, terminal.screen, keys)).toBe(key);
  });

  it('stops on Ctrl+C', async () => {
    const { raw, terminal } = typing('\u0003');
    await expect(readNavigationKey(raw, terminal.screen, keys)).rejects.toBeInstanceOf(InputCancelledError);
  });
});

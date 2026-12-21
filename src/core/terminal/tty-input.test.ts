import { faker } from '@faker-js/faker';
import { fakePin } from '#src/testing/faker.ts';
import { asError } from '#src/testing/as-error.ts';
import { expect, describe, test as it } from 'vitest';
import { FakeTerminal } from '#src/testing/fake-terminal.ts';
import { resultOrError } from '#src/testing/result-or-error.ts';
import { RawTerminal } from '#src/core/terminal/raw-terminal.ts';
import { maskedPrompt, visiblePrompt } from '#src/testing/screen-text.ts';
import { EntryRefusedError } from '#src/core/terminal/entry-refused-error.ts';
import { InvalidAnswerError } from '#src/core/terminal/invalid-answer-error.ts';
import { InputCancelledError } from '#src/core/terminal/input-cancelled-error.ts';
import { readMaskedInput, readVisibleLine } from '#src/core/terminal/tty-input.ts';

const masked = { prompt: 'PIN: ', label: 'PIN', maxBytes: 8 } as const;
const lengthShown = { ...masked, showsLength: true } as const;
const visible = { prompt: 'Pick: ', label: 'Choice', validAnswers: ['12', 'ab', 'c', 'y', 'ok', 'sign'] } as const;
const signOnly = { prompt: 'Pick: ', label: 'Choice', validAnswers: ['sign'] } as const;

/**
 * Opens a raw terminal on a fake whose user types the given chunks at the first prompt.
 *
 * @param {...(string | Buffer)} chunks - The keystrokes for the first prompt.
 *
 * @returns {{ terminal: FakeTerminal; raw: RawTerminal }} The fake and the raw terminal on it.
 */
function openTerminal(...chunks: (string | Buffer)[]): { terminal: FakeTerminal; raw: RawTerminal } {
  const terminal = new FakeTerminal().willType(...chunks);
  return { terminal, raw: RawTerminal.open(terminal, { onInterrupt: () => undefined, drainMs: 0 }) };
}

/**
 * Starts a masked read, types the chunks and returns the outcome.
 *
 * @param {...(string | Buffer)} chunks - The keystrokes for the PIN prompt.
 *
 * @returns {{ terminal: FakeTerminal; result: Promise<Buffer> }} The fake, and the pending read.
 */
function typeMasked(...chunks: (string | Buffer)[]): {
  terminal: FakeTerminal;
  result: Promise<Buffer>;
} {
  const { terminal, raw } = openTerminal(...chunks);
  return { terminal, result: readMaskedInput(raw, terminal.screen, masked) };
}

const DEL = '\u007f';
const BS = '\u0008';

/**
 * Captures the terminal state, to check it is back to discarding input in raw mode after a read.
 *
 * @param {FakeTerminal} terminal - The fake stdin.
 *
 * @returns {{ rawModes: boolean[]; dataListeners: number }} The raw-mode switches and the `data` listener count.
 */
function terminalState(terminal: FakeTerminal): { rawModes: boolean[]; dataListeners: number } {
  return { rawModes: terminal.rawModes, dataListeners: terminal.listenerCount('data') };
}

/** Terminal state after a read: still raw, only the discarding listener left. */
const idle = { rawModes: [true], dataListeners: 1 };

describe('readMaskedInput', () => {
  it('returns the typed bytes without echoing them, and restores the terminal', async () => {
    const { terminal, result } = typeMasked('12', '34\r');
    const pin = await result;
    expect(pin).toStrictEqual(Buffer.from('1234'));
    expect(terminal.screen.text).toBe(`${maskedPrompt(masked.prompt)}\n`);
    expect(terminalState(terminal)).toStrictEqual(idle);
  });

  it('zeroes every incoming chunk after copying it', async () => {
    const { terminal, result } = typeMasked('ab', 'cd\n');
    await result;
    for (const chunk of terminal.chunks) {
      expect(chunk.every((byte) => byte === 0)).toBe(true);
    }
  });

  it('keeps the bytes exactly as typed, without trimming', async () => {
    const { result } = typeMasked(' 1 2 \r');
    expect(await result).toStrictEqual(Buffer.from(' 1 2 '));
  });

  it('stops at the first Enter and ignores what follows', async () => {
    const { result } = typeMasked('abc\rdef\r');
    expect(await result).toStrictEqual(Buffer.from('abc'));
  });

  it('handles backspace (DEL and BS), removing a whole UTF-8 character', async () => {
    const { result } = typeMasked(`ab${DEL}`, 'cé', Buffer.from([0x08]), `d€${DEL}`, `${DEL}x\r`);
    expect(await result).toStrictEqual(Buffer.from('acx'));
  });

  it('ignores backspace on empty input', async () => {
    const { result } = typeMasked('\u007f\u007fa\r');
    expect(await result).toStrictEqual(Buffer.from('a'));
  });

  it('removes a stray continuation byte without eating the character before it', async () => {
    const { result } = typeMasked(Buffer.from([0x61, 0x80, 0x7f, 0x0d]));
    expect(await result).toStrictEqual(Buffer.from('a'));
  });
});

describe('readMaskedInput with showsLength', () => {
  it('shows one * per character, and never the characters', async () => {
    const word = faker.string.alpha({ casing: 'lower', length: { min: 3, max: masked.maxBytes } });
    const { terminal, raw } = openTerminal(word, '\r');
    expect(await readMaskedInput(raw, terminal.screen, lengthShown)).toStrictEqual(Buffer.from(word));
    expect(terminal.screen.text).toBe(`${maskedPrompt(masked.prompt)}${'*'.repeat(word.length)}\n`);
  });

  it('erases one * per backspace, and none on an empty entry', async () => {
    const kept = faker.string.alpha();
    const { terminal, raw } = openTerminal(DEL, `${faker.string.alpha(2)}${DEL}`, `${BS}${BS}`, `${kept}\r`);
    expect(await readMaskedInput(raw, terminal.screen, lengthShown)).toStrictEqual(Buffer.from(kept));
    expect(terminal.screen.text).toBe(`${maskedPrompt(masked.prompt)}**\b \b\b \b*\n`);
  });

  it('counts a multi-byte character as one *, and a stray continuation byte as none', async () => {
    const { terminal, raw } = openTerminal(`é€${DEL}`, Buffer.from([0x80]), `${DEL}${faker.string.alpha()}\r`);
    await readMaskedInput(raw, terminal.screen, lengthShown);
    expect(terminal.screen.text).toBe(`${maskedPrompt(masked.prompt)}**\b \b\b \b*\n`);
  });

  it('ignores characters past the limit, so backspace removes the last one shown', async () => {
    const word = faker.string.alpha(masked.maxBytes);
    const { terminal, raw } = openTerminal(`${word}${faker.string.alpha(3)}${DEL}\r`);
    expect(await readMaskedInput(raw, terminal.screen, lengthShown)).toStrictEqual(Buffer.from(word.slice(0, -1)));
    expect(terminal.screen.text).toBe(`${maskedPrompt(masked.prompt)}${'*'.repeat(word.length)}\b \b\n`);
  });

  it('shows no * for a control key, which refuses the entry', async () => {
    const length = faker.number.int({ min: 1, max: masked.maxBytes });
    const { terminal, raw } = openTerminal(`${faker.string.alpha(length)}\t`);
    const error = await resultOrError(readMaskedInput(raw, terminal.screen, lengthShown));
    expect(error).toBeInstanceOf(EntryRefusedError);
    expect(terminal.screen.text).toBe(`${maskedPrompt(masked.prompt)}${'*'.repeat(length)}\n`);
  });
});

describe('readMaskedInput limits', () => {
  it('accepts exactly maxBytes', async () => {
    const pin = faker.string.numeric(masked.maxBytes);
    const { result } = typeMasked(`${pin}\r`);
    expect(await result).toStrictEqual(Buffer.from(pin));
  });

  it('rejects input longer than maxBytes and restores the terminal', async () => {
    const { terminal, result } = typeMasked(`${faker.string.numeric(masked.maxBytes + 1)}\r`);
    await expect(result).rejects.toThrow('PIN is longer than 8 bytes');
    expect(terminalState(terminal)).toStrictEqual(idle);
    expect(terminal.chunks[0]?.every((byte) => byte === 0)).toBe(true);
  });

  it.each([
    ['Ctrl+C', '\u0003'],
    ['Ctrl+D', '\u0004'],
  ])('cancels on %s', async (_name, key) => {
    const { terminal, result } = typeMasked(`12${key}`);
    const error = await resultOrError(result);
    expect(error).toBeInstanceOf(InputCancelledError);
    expect(asError(error).message).toBe('PIN entry cancelled');
    expect(terminal.screen.text).toBe(`${maskedPrompt(masked.prompt)}\n`);
    expect(terminalState(terminal)).toStrictEqual(idle);
  });

  it.each([
    ['Tab', '\t'],
    ['Esc', '\u001b'],
    ['an arrow key', '\u001b[A'],
    ['Ctrl+U', '\u0015'],
  ])('refuses %s, so a stray key never reaches the card as part of the PIN', async (_name, key) => {
    const { terminal, result } = typeMasked(`12${key}34\r`);
    const error = await resultOrError(result);
    expect(error).toBeInstanceOf(EntryRefusedError);
    expect(asError(error).message).toBe('PIN contains a control key (Tab, Esc, an arrow or a Ctrl key); type it again');
    expect(terminalState(terminal)).toStrictEqual(idle);
    expect(terminal.chunks[0]?.every((byte) => byte === 0)).toBe(true);
  });

  it('returns a copy that does not share memory with the working buffer', async () => {
    const { result } = typeMasked('abc\r');
    const pin = await result;
    expect(pin.buffer.byteLength).toBe(pin.length);
  });
});

describe('readVisibleLine', () => {
  it('echoes printable ASCII and returns the line', async () => {
    const { terminal, raw } = openTerminal('1', '2\r');
    expect(await readVisibleLine(raw, terminal.screen, visible)).toBe('12');
    expect(terminal.screen.text).toBe(`${visiblePrompt(visible.prompt)}12\n`);
    expect(terminalState(terminal)).toStrictEqual(idle);
  });

  it('erases on backspace and ignores control and non-ASCII bytes', async () => {
    const { terminal, raw } = openTerminal(`ab${DEL}`, `${BS}c`, '\u001bé\t', DEL, `${DEL}y\n`);
    expect(await readVisibleLine(raw, terminal.screen, visible)).toBe('y');
    expect(terminal.screen.text).toBe(`${visiblePrompt(visible.prompt)}ab\b \b\b \bc\b \by\n`);
  });
});

describe('readVisibleLine accepted answers', () => {
  it('echoes a prefix of an accepted answer in clear and returns it', async () => {
    const { terminal, raw } = openTerminal('si\r');
    expect(await readVisibleLine(raw, terminal.screen, signOnly)).toBe('si');
    expect(terminal.screen.text).toBe(`${visiblePrompt(visible.prompt)}si\n`);
  });

  it('echoes a PIN typed at the prompt as * only, and rejects it', async () => {
    const pin = fakePin();
    const { terminal, raw } = openTerminal(`${pin}\r`);
    const result = readVisibleLine(raw, terminal.screen, signOnly);
    await expect(result).rejects.toThrow('Invalid Choice: not an accepted answer');
    await expect(result).rejects.toBeInstanceOf(InvalidAnswerError);
    expect(terminal.screen.text).toBe(`${visiblePrompt(visible.prompt)}${'*'.repeat(pin.length)}\n`);
    expect(terminalState(terminal)).toStrictEqual(idle);
  });

  it('masks everything after the first character that leaves the accepted answers', async () => {
    const pin = fakePin();
    const { terminal, raw } = openTerminal('sign', pin, '\r');
    await expect(readVisibleLine(raw, terminal.screen, signOnly)).rejects.toThrow('Invalid Choice');
    expect(terminal.screen.text).toBe(`${visiblePrompt(visible.prompt)}sign${'*'.repeat(pin.length)}\n`);

    const second = openTerminal('xsign\r');
    await expect(readVisibleLine(second.raw, second.terminal.screen, signOnly)).rejects.toThrow('Invalid Choice');
    expect(second.terminal.screen.text).toBe(`${visiblePrompt(visible.prompt)}*****\n`);
  });

  it('erases the * of masked characters on backspace, so the answer can be corrected', async () => {
    const { terminal, raw } = openTerminal('sig', 'n12', `${DEL}${DEL}`, '\r');
    expect(await readVisibleLine(raw, terminal.screen, signOnly)).toBe('sign');
    expect(terminal.screen.text).toBe(`${visiblePrompt(visible.prompt)}sign**\b \b\b \b\n`);
  });

  it('cancels on Ctrl+C after masked characters', async () => {
    const { terminal, raw } = openTerminal('sign1\u0003');
    const error = await resultOrError(readVisibleLine(raw, terminal.screen, signOnly));
    expect(error).toBeInstanceOf(InputCancelledError);
  });

  it('cancels on Ctrl+C', async () => {
    const { terminal, raw } = openTerminal('1\u0003');
    const error = await resultOrError(readVisibleLine(raw, terminal.screen, visible));
    expect(error).toBeInstanceOf(InputCancelledError);
    expect(asError(error).message).toBe('Choice entry cancelled');
  });

  it('never takes keystrokes typed before the prompt', async () => {
    const { terminal, raw } = openTerminal('ok\r');
    terminal.type('sign\r');
    expect(await readVisibleLine(raw, terminal.screen, visible)).toBe('ok');
    expect(terminal.screen.text).toBe(`${visiblePrompt(visible.prompt)}ok\n`);
  });
});

describe('readMaskedInput type-ahead', () => {
  it('never takes keystrokes typed before the prompt as the PIN', async () => {
    const [pin, typeAhead] = [fakePin(), fakePin()];
    const { terminal, result } = typeMasked(`${pin}\r`);
    terminal.type(`${typeAhead}\r`);
    expect(await result).toStrictEqual(Buffer.from(pin));
  });
});

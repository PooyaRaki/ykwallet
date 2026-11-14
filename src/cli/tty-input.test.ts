import { describe, expect, test as it } from 'bun:test';
import { RawTerminal } from './raw-terminal.ts';
import { FakeTerminal } from '../testing/fake-terminal.ts';
import { readMaskedInput, readVisibleLine } from './tty-input.ts';
import { InputCancelledError } from './input-cancelled-error.ts';

const masked = { prompt: 'PIN: ', label: 'PIN', maxBytes: 8 } as const;
const visible = { prompt: 'Pick: ', label: 'Choice', maxLength: 4 } as const;

/**
 * Opens a raw terminal on a fake whose user types the given chunks at the first prompt.
 *
 * @param chunks - Keystrokes.
 * @returns The fake and the raw terminal.
 */
function openTerminal(...chunks: (string | Buffer)[]): { terminal: FakeTerminal; raw: RawTerminal } {
  const terminal = new FakeTerminal().willType(...chunks);
  return { terminal, raw: RawTerminal.open(terminal, { onInterrupt: () => undefined, drainMs: 0 }) };
}

/**
 * Starts a masked read, types the chunks and returns the outcome.
 *
 * @param chunks - Keystrokes.
 * @returns The terminal, its screen text accessor and the pending read.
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
 * Checks that the terminal is back to discarding input in raw mode after a read.
 *
 * @param terminal - Fake terminal.
 * @returns Raw-mode switches and remaining data listeners.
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
    expect(pin).toEqual(Buffer.from('1234'));
    expect(terminal.screen.text).toBe('PIN: \n');
    expect(terminalState(terminal)).toEqual(idle);
  });

  it('zeroes every incoming chunk after copying it', async () => {
    const { terminal, result } = typeMasked('ab', 'cd\n');
    await result;
    for (const chunk of terminal.chunks) {
      expect(chunk.every((byte) => byte === 0)).toBe(true);
    }
  });

  it('keeps the bytes exactly as typed, without trimming', async () => {
    const { result } = typeMasked(' 1 2 \t\r');
    expect(await result).toEqual(Buffer.from(' 1 2 \t'));
  });

  it('stops at the first Enter and ignores what follows', async () => {
    const { result } = typeMasked('abc\rdef\r');
    expect(await result).toEqual(Buffer.from('abc'));
  });

  it('handles backspace (DEL and BS), removing a whole UTF-8 character', async () => {
    const { result } = typeMasked(`ab${DEL}`, 'cé', Buffer.from([0x08]), `d€${DEL}`, `${DEL}x\r`);
    expect(await result).toEqual(Buffer.from('acx'));
  });

  it('ignores backspace on empty input', async () => {
    const { result } = typeMasked('\u007f\u007fa\r');
    expect(await result).toEqual(Buffer.from('a'));
  });

  it('removes a stray continuation byte without eating the character before it', async () => {
    const { result } = typeMasked(Buffer.from([0x61, 0x80, 0x7f, 0x0d]));
    expect(await result).toEqual(Buffer.from('a'));
  });
});

describe('readMaskedInput limits', () => {
  it('accepts exactly maxBytes', async () => {
    const { result } = typeMasked('12345678\r');
    expect(await result).toEqual(Buffer.from('12345678'));
  });

  it('rejects input longer than maxBytes and restores the terminal', async () => {
    const { terminal, result } = typeMasked('123456789\r');
    await expect(result).rejects.toThrow('PIN is longer than 8 bytes');
    expect(terminalState(terminal)).toEqual(idle);
    expect(terminal.chunks[0]?.every((byte) => byte === 0)).toBe(true);
  });

  it.each([
    ['Ctrl+C', '\u0003'],
    ['Ctrl+D', '\u0004'],
  ])('cancels on %s', async (_name, key) => {
    const { terminal, result } = typeMasked(`12${key}`);
    const error = await result.catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(InputCancelledError);
    expect((error as Error).message).toBe('PIN entry cancelled');
    expect(terminal.screen.text).toBe('PIN: \n');
    expect(terminalState(terminal)).toEqual(idle);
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
    expect(terminal.screen.text).toBe('Pick: 12\n');
    expect(terminalState(terminal)).toEqual(idle);
  });

  it('erases on backspace and ignores control and non-ASCII bytes', async () => {
    const { terminal, raw } = openTerminal(`ab${DEL}`, `${BS}c`, '\u001bé\t', DEL, `${DEL}y\n`);
    expect(await readVisibleLine(raw, terminal.screen, visible)).toBe('y');
    expect(terminal.screen.text).toBe('Pick: ab\b \b\b \bc\b \by\n');
  });

  it('accepts an answer of exactly the maximum length', async () => {
    const { terminal, raw } = openTerminal('sign\r');
    expect(await readVisibleLine(raw, terminal.screen, visible)).toBe('sign');
  });

  it('echoes characters beyond the maximum length as * and rejects the answer on Enter', async () => {
    const { terminal, raw } = openTerminal('sign', '123456', '\r');
    const result = readVisibleLine(raw, terminal.screen, visible);
    await expect(result).rejects.toThrow('Choice is longer than 4 characters');
    expect(terminal.screen.text).toBe('Pick: sign******\n');
    expect(terminal.screen.text).not.toContain('123456');
    expect(terminalState(terminal)).toEqual(idle);
  });

  it('erases the * of extra characters on backspace, so the answer can be corrected', async () => {
    const { terminal, raw } = openTerminal('sig', 'n12', `${DEL}${DEL}`, '\r');
    expect(await readVisibleLine(raw, terminal.screen, visible)).toBe('sign');
    expect(terminal.screen.text).toBe('Pick: sign**\b \b\b \b\n');
  });

  it('says "character" for a maximum of one', async () => {
    const { terminal, raw } = openTerminal('yes\r');
    const result = readVisibleLine(raw, terminal.screen, { ...visible, maxLength: 1 });
    await expect(result).rejects.toThrow('Choice is longer than 1 character');
    expect(terminal.screen.text).toBe('Pick: y**\n');
  });

  it('cancels on Ctrl+C after extra characters', async () => {
    const { terminal, raw } = openTerminal('sign1\u0003');
    const error = await readVisibleLine(raw, terminal.screen, visible).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(InputCancelledError);
  });

  it('cancels on Ctrl+C', async () => {
    const { terminal, raw } = openTerminal('1\u0003');
    const error = await readVisibleLine(raw, terminal.screen, visible).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(InputCancelledError);
    expect((error as Error).message).toBe('Choice entry cancelled');
  });

  it('never takes keystrokes typed before the prompt', async () => {
    const { terminal, raw } = openTerminal('ok\r');
    terminal.type('sign\r');
    expect(await readVisibleLine(raw, terminal.screen, visible)).toBe('ok');
    expect(terminal.screen.text).toBe('Pick: ok\n');
  });
});

describe('readMaskedInput type-ahead', () => {
  it('never takes keystrokes typed before the prompt as the PIN', async () => {
    const { terminal, result } = typeMasked('123456\r');
    terminal.type('999999\r');
    expect(await result).toEqual(Buffer.from('123456'));
  });
});

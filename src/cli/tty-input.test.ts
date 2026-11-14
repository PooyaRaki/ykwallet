import { describe, expect, test as it } from 'bun:test';
import { FakeOutput } from '../testing/fake-output.ts';
import { FakeTerminal } from '../testing/fake-terminal.ts';
import { readMaskedInput, readVisibleLine } from './tty-input.ts';
import { InputCancelledError } from './input-cancelled-error.ts';

const masked = { prompt: 'PIN: ', label: 'PIN', maxBytes: 8 } as const;
const visible = { prompt: 'Pick: ', label: 'Choice' } as const;

/**
 * Starts a masked read, types the chunks and returns the outcome.
 *
 * @param chunks - Keystrokes.
 * @returns The terminal, output and the pending read.
 */
function typeMasked(...chunks: (string | Buffer)[]): {
  terminal: FakeTerminal;
  output: FakeOutput;
  result: Promise<Buffer>;
} {
  const terminal = new FakeTerminal().willType(...chunks);
  const output = new FakeOutput();
  return { terminal, output, result: readMaskedInput(terminal, output, masked) };
}

const DEL = '\u007f';
const BS = '\u0008';

/** Terminal state after a read that restored everything. */
const restored = { rawModes: [true, false], pauseCount: 1, dataListeners: 0 };

/**
 * Captures what matters to check that the terminal was restored.
 *
 * @param terminal - Fake terminal.
 * @returns Raw-mode switches, pause count and remaining data listeners.
 */
function terminalState(terminal: FakeTerminal): typeof restored {
  return {
    rawModes: terminal.rawModes,
    pauseCount: terminal.pauseCount,
    dataListeners: terminal.listenerCount('data'),
  };
}

describe('readMaskedInput', () => {
  it('returns the typed bytes without echoing them, and restores the terminal', async () => {
    const { terminal, output, result } = typeMasked('12', '34\r');
    const pin = await result;
    expect(pin).toEqual(Buffer.from('1234'));
    expect(output.text).toBe('PIN: \n');
    expect(terminalState(terminal)).toEqual(restored);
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
    expect(terminalState(terminal)).toEqual(restored);
    expect(terminal.chunks[0]?.every((byte) => byte === 0)).toBe(true);
  });

  it.each([
    ['Ctrl+C', '\u0003'],
    ['Ctrl+D', '\u0004'],
  ])('cancels on %s', async (_name, key) => {
    const { terminal, output, result } = typeMasked(`12${key}`);
    const error = await result.catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(InputCancelledError);
    expect((error as Error).message).toBe('PIN entry cancelled');
    expect(output.text).toBe('PIN: \n');
    expect(terminalState(terminal)).toEqual(restored);
  });

  it('returns a copy that does not share memory with the working buffer', async () => {
    const { result } = typeMasked('abc\r');
    const pin = await result;
    expect(pin.buffer.byteLength).toBe(pin.length);
  });

  it('refuses a non-TTY stdin without touching it', async () => {
    const terminal = new FakeTerminal(false);
    await expect(readMaskedInput(terminal, new FakeOutput(), masked)).rejects.toThrow(
      'PIN must be entered on an interactive terminal',
    );
    expect(terminal.rawModes).toEqual([]);
  });

  it('refuses a TTY without raw mode support', async () => {
    const terminal = new FakeTerminal();
    const noRawMode = {
      // biome-ignore lint/style/useNamingConvention: property name is defined by Node's tty.ReadStream.
      isTTY: true,
      on: terminal.on.bind(terminal),
      removeListener: terminal.removeListener.bind(terminal),
      resume: terminal.resume.bind(terminal),
      pause: terminal.pause.bind(terminal),
    };
    await expect(readMaskedInput(noRawMode, new FakeOutput(), masked)).rejects.toThrow(
      'PIN must be entered on an interactive terminal',
    );
  });
});

describe('readVisibleLine', () => {
  it('echoes printable ASCII and returns the line', async () => {
    const terminal = new FakeTerminal().willType('1', '2\r');
    const output = new FakeOutput();
    expect(await readVisibleLine(terminal, output, visible)).toBe('12');
    expect(output.text).toBe('Pick: 12\n');
    expect(terminalState(terminal)).toEqual(restored);
  });

  it('erases on backspace and ignores control and non-ASCII bytes', async () => {
    const terminal = new FakeTerminal().willType(`ab${DEL}`, `${BS}c`, '\u001bé\t', DEL, `${DEL}y\n`);
    const output = new FakeOutput();
    expect(await readVisibleLine(terminal, output, visible)).toBe('y');
    expect(output.text).toBe('Pick: ab\b \b\b \bc\b \by\n');
  });

  it('rejects more than 16 characters', async () => {
    const terminal = new FakeTerminal().willType('x'.repeat(17));
    const result = readVisibleLine(terminal, new FakeOutput(), visible);
    await expect(result).rejects.toThrow('Choice is longer than 16 characters');
    expect(terminalState(terminal)).toEqual(restored);
  });

  it('cancels on Ctrl+C', async () => {
    const terminal = new FakeTerminal().willType('1\u0003');
    const error = await readVisibleLine(terminal, new FakeOutput(), visible).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(InputCancelledError);
    expect((error as Error).message).toBe('Choice entry cancelled');
  });

  it('refuses a non-TTY stdin', async () => {
    await expect(readVisibleLine(new FakeTerminal(false), new FakeOutput(), visible)).rejects.toThrow(
      'Choice must be entered on an interactive terminal',
    );
  });
});

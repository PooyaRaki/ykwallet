import { describe, expect, test as it } from 'bun:test';
import { RawTerminal } from './raw-terminal.ts';
import { FakeTerminal } from '../testing/fake-terminal.ts';

/**
 * Opens a raw terminal on a fake with a short drain.
 *
 * @param terminal - Fake terminal.
 * @returns The raw terminal and the interrupts it reported.
 */
function open(terminal = new FakeTerminal()): { raw: RawTerminal; terminal: FakeTerminal; interrupts: number[] } {
  const interrupts: number[] = [];
  const raw = RawTerminal.open(terminal, { onInterrupt: () => interrupts.push(1), drainMs: 5 });
  return { raw, terminal, interrupts };
}

/**
 * Reads one line of bytes (until Enter) through the raw terminal.
 *
 * @param raw - Raw terminal.
 * @param terminal - The fake behind it.
 * @returns The bytes read, as text.
 */
async function readLine(raw: RawTerminal, terminal: FakeTerminal): Promise<string> {
  const bytes: number[] = [];
  await raw.read(terminal.screen, 'Answer: ', (byte) => {
    if (byte === 0x0d) {
      return true;
    }
    bytes.push(byte);
    return false;
  });
  return Buffer.from(bytes).toString();
}

describe('RawTerminal.open', () => {
  it('switches to raw mode once and starts listening until closed', () => {
    const { raw, terminal } = open();
    expect(terminal.rawModes).toEqual([true]);
    expect(terminal.listenerCount('data')).toBe(1);
    expect(terminal.resumeCount).toBe(1);
    raw.close();
    raw.close();
    expect(terminal.rawModes).toEqual([true, false]);
    expect(terminal.listenerCount('data')).toBe(0);
    expect(terminal.pauseCount).toBe(1);
  });

  it('refuses a non-TTY stdin without touching it', () => {
    const terminal = new FakeTerminal(false);
    expect(() => open(terminal)).toThrow('This command must be run on an interactive terminal');
    expect(terminal.rawModes).toEqual([]);
    expect(terminal.listenerCount('data')).toBe(0);
  });

  it('refuses a TTY without raw mode support', () => {
    const terminal = new FakeTerminal();
    const noRawMode = {
      // biome-ignore lint/style/useNamingConvention: property name is defined by Node's tty.ReadStream.
      isTTY: true,
      on: terminal.on.bind(terminal),
      removeListener: terminal.removeListener.bind(terminal),
      resume: terminal.resume.bind(terminal),
      pause: terminal.pause.bind(terminal),
    };
    expect(() => RawTerminal.open(noRawMode, { onInterrupt: () => undefined })).toThrow(
      'This command must be run on an interactive terminal',
    );
  });
});

describe('RawTerminal type-ahead', () => {
  it('discards and zeroes bytes typed while no prompt is shown, without echoing them', async () => {
    const { raw, terminal } = open();
    terminal.willType('42\r');
    terminal.type('999999\r', 'sign\r');
    expect(await readLine(raw, terminal)).toBe('42');
    expect(terminal.screen.text).toBe('Answer: \n');
    expect(terminal.chunks.every((chunk) => chunk.every((byte) => byte === 0))).toBe(true);
    raw.close();
  });

  it('discards bytes that arrive after the read starts but before the prompt is written', async () => {
    const { raw, terminal } = open();
    terminal.willType('ok\r');
    const line = readLine(raw, terminal);
    terminal.type('early\r');
    await new Promise((resolve) => setTimeout(resolve, 1));
    terminal.type('late\r');
    expect(await line).toBe('ok');
    raw.close();
  });

  it('ignores bytes after the handler reports completion, and keeps raw mode between reads', async () => {
    const { raw, terminal } = open();
    terminal.willType('a\rb\r').willType('c\r');
    expect(await readLine(raw, terminal)).toBe('a');
    expect(await readLine(raw, terminal)).toBe('c');
    expect(terminal.rawModes).toEqual([true]);
    raw.close();
  });
});

describe('RawTerminal interrupts and errors', () => {
  it('on Ctrl+C while idle, restores the terminal and reports an interrupt', () => {
    const { terminal, interrupts } = open();
    terminal.type('x');
    expect(interrupts).toEqual([]);
    terminal.type('ab\u0003');
    expect(interrupts).toEqual([1]);
    expect(terminal.rawModes).toEqual([true, false]);
    expect(terminal.listenerCount('data')).toBe(0);
  });

  it('ignores Ctrl+D while idle', () => {
    const { raw, terminal, interrupts } = open();
    terminal.type('\u0004');
    expect(interrupts).toEqual([]);
    raw.close();
  });

  it('rejects the read with what the handler throws, then goes back to idle', async () => {
    const { raw, terminal, interrupts } = open();
    terminal.willType('x');
    const read = raw.read(terminal.screen, 'Answer: ', () => {
      throw new Error('bad key');
    });
    await expect(read).rejects.toThrow('bad key');
    expect(terminal.screen.text).toBe('Answer: \n');
    terminal.type('\u0003');
    expect(interrupts).toEqual([1]);
  });

  it('refuses to read once closed, or while another read is active', async () => {
    const { raw, terminal } = open();
    terminal.willType('a\r');
    const first = readLine(raw, terminal);
    await expect(readLine(raw, terminal)).rejects.toThrow('A terminal prompt is already active');
    expect(await first).toBe('a');
    raw.close();
    await expect(readLine(raw, terminal)).rejects.toThrow('The terminal is closed');
  });

  it('fails instead of waiting forever when closed during the drain (Ctrl+C typed ahead)', async () => {
    const { raw, terminal, interrupts } = open();
    const pending = readLine(raw, terminal);
    terminal.type('\u0003');
    await expect(pending).rejects.toThrow('The terminal is closed');
    expect(interrupts).toEqual([1]);
    expect(terminal.screen.text).toBe('');
  });
});

describe('RawTerminal end of input', () => {
  it.each([['end'], ['error']] as const)('rejects an active prompt when stdin emits %s', async (event) => {
    const { raw, terminal } = open();
    terminal.willEmit(event);
    await expect(readLine(raw, terminal)).rejects.toThrow('Terminal input closed');
    expect(terminal.screen.text).toBe('Answer: \n');
    await expect(readLine(raw, terminal)).rejects.toThrow('Terminal input closed');
    raw.close();
    expect(terminal.listenerCount('end') + terminal.listenerCount('error')).toBe(0);
  });

  it('rejects a later prompt when stdin ended while no prompt was shown', async () => {
    const { raw, terminal } = open();
    terminal.emit('end');
    await expect(readLine(raw, terminal)).rejects.toThrow('Terminal input closed');
    expect(terminal.screen.text).toBe('');
    raw.close();
  });

  it('rejects a prompt whose drain is running when stdin ends', async () => {
    const { raw, terminal } = open();
    const pending = readLine(raw, terminal);
    terminal.emit('end');
    await expect(pending).rejects.toThrow('Terminal input closed');
    expect(terminal.screen.text).toBe('');
    raw.close();
  });
});

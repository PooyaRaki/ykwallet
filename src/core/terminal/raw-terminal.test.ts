import { faker } from '@faker-js/faker';
import { expect, describe, test as it } from 'vitest';
import { FakeTerminal } from '#src/testing/fake-terminal.ts';
import { RawTerminal } from '#src/core/terminal/raw-terminal.ts';
import type { ByteHandler, ReadOptions } from '#src/core/terminal/terminal.types.ts';

/** The prompt used by {@link readLine} (random per run). */
const prompt = `${faker.lorem.word()}: `;

/**
 * Three distinct random words to type.
 *
 * @returns {[string, string, string]} The words.
 */
function threeWords(): [string, string, string] {
  const word = faker.lorem.word();
  return [`${word}a`, `${word}b`, `${word}c`];
}

/**
 * Opens a raw terminal on a fake with a short drain.
 *
 * @param {FakeTerminal} [terminal] - The fake stdin (a fresh TTY by default).
 *
 * @returns {{ raw: RawTerminal; terminal: FakeTerminal; interrupts: number[] }} The raw terminal, its fake, and one
 * entry per interrupt reported.
 */
function open(terminal: FakeTerminal = new FakeTerminal()): {
  raw: RawTerminal;
  terminal: FakeTerminal;
  interrupts: number[];
} {
  const interrupts: number[] = [];
  const raw = RawTerminal.open(terminal, {
    onInterrupt: () => {
      interrupts.push(1);
    },
    drainMs: 5,
  });
  return { raw, terminal, interrupts };
}

/**
 * Reads one line of bytes (until Enter) through the raw terminal.
 *
 * @param {RawTerminal} raw - The raw terminal.
 * @param {FakeTerminal} terminal - Its fake, whose screen receives the prompt.
 * @param {ReadOptions} [options] - Passed to the read (type-ahead is discarded by default).
 *
 * @returns {Promise<string>} The bytes typed before Enter, as text.
 */
async function readLine(raw: RawTerminal, terminal: FakeTerminal, options?: ReadOptions): Promise<string> {
  const bytes: number[] = [];
  const onByte: ByteHandler = (byte: number): boolean => {
    if (byte === 0x0d) {
      return true;
    }
    bytes.push(byte);
    return false;
  };
  await raw.read(terminal.screen, prompt, onByte, options);
  return Buffer.from(bytes).toString();
}

describe('RawTerminal.open', () => {
  it('switches to raw mode once and starts listening until closed', () => {
    const { raw, terminal } = open();
    expect(terminal.rawModes).toStrictEqual([true]);
    expect(terminal.listenerCount('data')).toBe(1);
    expect(terminal.resumeCount).toBe(1);
    raw.close();
    raw.close();
    expect(terminal.rawModes).toStrictEqual([true, false]);
    expect(terminal.listenerCount('data')).toBe(0);
    expect(terminal.pauseCount).toBe(1);
  });

  it('refuses a non-TTY stdin without touching it', () => {
    const terminal = new FakeTerminal(false);
    expect(() => open(terminal)).toThrow('This command must be run on an interactive terminal');
    expect(terminal.rawModes).toStrictEqual([]);
    expect(terminal.listenerCount('data')).toBe(0);
  });

  it('refuses a TTY without raw mode support', () => {
    const terminal = new FakeTerminal();
    const noRawMode = {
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
    const [answer, ahead, later] = threeWords();
    terminal.willType(`${answer}\r`);
    terminal.type(`${ahead}\r`, `${later}\r`);
    expect(await readLine(raw, terminal)).toBe(answer);
    expect(terminal.screen.text).toBe(`${prompt}\n`);
    expect(terminal.chunks.every((chunk) => chunk.every((byte) => byte === 0))).toBe(true);
    raw.close();
  });

  it('discards bytes that arrive after the read starts but before the prompt is written', async () => {
    const { raw, terminal } = open();
    const [answer, early, late] = threeWords();
    terminal.willType(`${answer}\r`);
    const line = readLine(raw, terminal);
    terminal.type(`${early}\r`);
    await new Promise((resolve) => {
      setTimeout(resolve, 1);
    });
    terminal.type(`${late}\r`);
    expect(await line).toBe(answer);
    raw.close();
  });

  it('ignores bytes after the handler reports completion, and keeps raw mode between reads', async () => {
    const { raw, terminal } = open();
    const [first, ignored, second] = threeWords();
    terminal.willType(`${first}\r${ignored}\r`).willType(`${second}\r`);
    expect(await readLine(raw, terminal)).toBe(first);
    expect(await readLine(raw, terminal)).toBe(second);
    expect(terminal.rawModes).toStrictEqual([true]);
    raw.close();
  });

  it('with keepTypeAhead, hands the rest of a chunk to the next such read', async () => {
    const { raw, terminal } = open();
    const [first, second, third] = threeWords();
    terminal.willType(`${first}\r${second}\r${third}\r`);
    const keep = { keepTypeAhead: true } as const;
    expect(await readLine(raw, terminal, keep)).toBe(first);
    expect(await readLine(raw, terminal, keep)).toBe(second);
    expect(await readLine(raw, terminal, keep)).toBe(third);
    raw.close();
  });

  it('drops the kept rest when the next read discards type-ahead', async () => {
    const { raw, terminal } = open();
    const [first, kept, answer] = threeWords();
    terminal.willType(`${first}\r${kept}\r`).willType(`${answer}\r`);
    expect(await readLine(raw, terminal, { keepTypeAhead: true })).toBe(first);
    expect(await readLine(raw, terminal)).toBe(answer);
    raw.close();
  });
});

describe('RawTerminal interrupts and errors', () => {
  it('on Ctrl+C while idle, restores the terminal and reports an interrupt', () => {
    const { terminal, interrupts } = open();
    terminal.type(faker.lorem.word());
    expect(interrupts).toStrictEqual([]);
    terminal.type(`${faker.lorem.word()}\u0003`);
    expect(interrupts).toStrictEqual([1]);
    expect(terminal.rawModes).toStrictEqual([true, false]);
    expect(terminal.listenerCount('data')).toBe(0);
  });

  it('ignores Ctrl+D while idle', () => {
    const { raw, terminal, interrupts } = open();
    terminal.type('\u0004');
    expect(interrupts).toStrictEqual([]);
    raw.close();
  });

  it('rejects the read with what the handler throws, then goes back to idle', async () => {
    const { raw, terminal, interrupts } = open();
    const message = faker.lorem.sentence();
    terminal.willType(faker.lorem.word());
    const read = raw.read(terminal.screen, prompt, () => {
      throw new Error(message);
    });
    await expect(read).rejects.toThrow(message);
    expect(terminal.screen.text).toBe(`${prompt}\n`);
    terminal.type('\u0003');
    expect(interrupts).toStrictEqual([1]);
  });

  it('refuses to read once closed, or while another read is active', async () => {
    const { raw, terminal } = open();
    const answer = faker.lorem.word();
    terminal.willType(`${answer}\r`);
    const first = readLine(raw, terminal);
    await expect(readLine(raw, terminal)).rejects.toThrow('A terminal prompt is already active');
    expect(await first).toBe(answer);
    raw.close();
    await expect(readLine(raw, terminal)).rejects.toThrow('The terminal is closed');
  });

  it('fails instead of waiting forever when closed during the drain (Ctrl+C typed ahead)', async () => {
    const { raw, terminal, interrupts } = open();
    const pending = readLine(raw, terminal);
    terminal.type('\u0003');
    await expect(pending).rejects.toThrow('The terminal is closed');
    expect(interrupts).toStrictEqual([1]);
    expect(terminal.screen.text).toBe('');
  });
});

describe('RawTerminal end of input', () => {
  it.each([['end'], ['error']] as const)('rejects an active prompt when stdin emits %s', async (event) => {
    const { raw, terminal } = open();
    terminal.willEmit(event);
    await expect(readLine(raw, terminal)).rejects.toThrow('Terminal input closed');
    expect(terminal.screen.text).toBe(`${prompt}\n`);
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

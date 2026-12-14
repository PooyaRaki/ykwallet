import { faker } from '@faker-js/faker';
import { asError } from '#src/testing/as-error.ts';
import { expect, describe, test as it } from 'vitest';
import { fakeWordIndices } from '#src/testing/faker.ts';
import { FakeTerminal } from '#src/testing/fake-terminal.ts';
import { mnemonicText } from '#src/testing/mnemonic-words.ts';
import { showSeed } from '#src/modules/setup/seed-display.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { RawTerminal } from '#src/core/terminal/raw-terminal.ts';
import { failureOf, runPrompt } from '#src/testing/prompt-run.ts';
import { CLEAR_SCREEN } from '#src/modules/setup/setup.constants.ts';
import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';
import { InputCancelledError } from '#src/core/terminal/input-cancelled-error.ts';

const CELL_PATTERN = /(?<number>\d+)\. +(?<word>[a-z]+)/gu;
const GRID_ROW = /\d+\. +[a-z]/u;

/**
 * Reads the numbered cells of the seed grid off the screen, in screen order.
 *
 * @param {string} screen - Everything written to the screen.
 *
 * @returns {string[]} Each cell as `<number>. <word>`.
 */
function cellsOn(screen: string): string[] {
  return Array.from(screen.matchAll(CELL_PATTERN), ({ groups }) => {
    const { number, word } = groups ?? {};
    return `${number}. ${word}`;
  });
}

/**
 * Reads the start column of every cell, row by row, from the grid lines of the screen.
 *
 * @param {string} screen - Everything written to the screen.
 *
 * @returns {number[][]} For each grid row, the column where each of its cells starts.
 */
function cellColumns(screen: string): number[][] {
  return screen
    .split('\n')
    .filter((line) => GRID_ROW.test(line))
    .map((line) => Array.from(line.matchAll(CELL_PATTERN), (match) => match.index));
}

/**
 * Checks that every byte chunk written to the screen is all zero.
 *
 * @param {readonly Uint8Array[]} chunks - The byte chunks, as the step left them.
 *
 * @returns {boolean} `true` when each byte of each chunk is 0.
 */
function areAllZeroed(chunks: readonly Uint8Array[]): boolean {
  return chunks.every((chunk) => chunk.every((byte) => byte === 0));
}

const words = fakeWordIndices();
const expectedCells = mnemonicText(words)
  .split(' ')
  .map((word, index) => `${index + 1}. ${word}`);

describe('showSeed', () => {
  it('prints the 24 numbered words, 4 per row in order, with the title and the paper note', async () => {
    const result = await runPrompt(['done\r'], (io) => showSeed(words, io));

    expect(result.settled.status).toBe('fulfilled');
    expect(cellsOn(result.screen)).toStrictEqual(expectedCells);
    expect(cellColumns(result.screen).map((row) => row.length)).toStrictEqual([4, 4, 4, 4, 4, 4]);
    expect(result.screen).toContain(`${EMOJI.seed} Recovery phrase (24 words)`);
    expect(result.screen).toContain('Write these 24 words down on paper');
    expect(result.screen).toContain('Never type them into a computer or photograph them');
    expect(result.screen).toEndWith(`done\n${CLEAR_SCREEN}`);
  });

  it('aligns the columns of every row', async () => {
    const result = await runPrompt(['done\r'], (io) => showSeed(words, io));
    const [first, ...rest] = cellColumns(result.screen);

    for (const row of rest) {
      expect(row).toStrictEqual(first);
    }
  });
});

describe('showSeed bytes', () => {
  it('writes the words from one byte buffer, and zeroes it once "done" is typed', async () => {
    const result = await runPrompt(['done\r'], (io) => showSeed(words, io));

    expect(result.screenBytes).toHaveLength(1);
    expect(areAllZeroed(result.screenBytes)).toBe(true);
  });

  it('leaves the words for the caller to zero', async () => {
    const copy = Uint16Array.from(words);

    await runPrompt(['done\r'], (io) => showSeed(words, io));

    expect(words).toStrictEqual(copy);
  });
});

describe('showSeed confirmation', () => {
  it('asks again after "don" and clears only once', async () => {
    const result = await runPrompt(['don\r', 'done\r'], (io) => showSeed(words, io));
    expect(result.settled.status).toBe('fulfilled');
    expect(result.screen.match(/Type "done"/gu)).toHaveLength(2);
    expect(result.screen.split(CLEAR_SCREEN)).toHaveLength(2);
    expect(result.screen).toEndWith(CLEAR_SCREEN);
  });

  it.each(['yes', 'ok', 'Done', 'donee'])('asks again after the non-answer %p, then accepts "done"', async (typed) => {
    const result = await runPrompt([`${typed}\r`, 'done\r'], (io) => showSeed(words, io));
    expect(result.settled.status).toBe('fulfilled');
    expect(result.screen.match(/Type "done"/gu)).toHaveLength(2);
    expect(result.screen).toEndWith(`done\n${CLEAR_SCREEN}`);
  });
});

describe('showSeed failures', () => {
  it('clears the screen and zeroes the words when cancelled', async () => {
    const result = await runPrompt(['\u0003'], (io) => showSeed(words, io));
    expect(failureOf(result)).toBeInstanceOf(InputCancelledError);
    expect(result.screen).toEndWith(CLEAR_SCREEN);
    expect(areAllZeroed(result.screenBytes)).toBe(true);
  });

  it('fails, and still clears the screen and zeroes the words, when stdin ends at the prompt', async () => {
    const terminal = new FakeTerminal().willEmit('end');
    const raw = RawTerminal.open(terminal, { onInterrupt: terminal.pause.bind(terminal), drainMs: 0 });
    const [settled] = await Promise.allSettled([showSeed(words, { terminal: raw, stderr: terminal.screen })]);
    raw.close();
    expect(settled.status).toBe('rejected');
    expect(settled.status === 'rejected' ? asError(settled.reason).message : '').toBe('Terminal input closed');
    expect(terminal.screen.text).toEndWith(CLEAR_SCREEN);
    expect(areAllZeroed(terminal.screen.byteChunks)).toBe(true);
  });

  it('shows nothing when a word index is outside the wordlist, and still clears the screen', async () => {
    const broken = Uint16Array.from(words);
    broken[faker.number.int({ min: 0, max: 23 })] = faker.number.int({ min: 2048, max: 65_535 });
    const result = await runPrompt(['done\r'], (io) => showSeed(broken, io));
    expect(asError(failureOf(result)).message).toBe('The seed grid does not fit the words');
    expect(result.screenBytes).toStrictEqual([]);
    expect(result.screen).toBe(CLEAR_SCREEN);
  });

  it('refuses to show the words when stderr is not a terminal (a redirect to a file or pipe)', async () => {
    const terminal = new FakeTerminal();
    terminal.screen.isTTY = false;
    const raw = RawTerminal.open(terminal, { onInterrupt: terminal.pause.bind(terminal), drainMs: 0 });
    const [settled] = await Promise.allSettled([showSeed(words, { terminal: raw, stderr: terminal.screen })]);
    raw.close();
    expect(settled.status === 'rejected' ? asError(settled.reason).message : '').toBe(SETUP_MESSAGES.stderrRedirected);
    expect(terminal.screen.byteChunks).toStrictEqual([]);
    expect(cellsOn(terminal.screen.text)).toStrictEqual([]);
  });
});

import { describe, expect, test as it } from 'bun:test';
import { formatSeed, showSeed } from '#src/cli/seed-display.ts';
import { InputCancelledError } from '#src/cli/input-cancelled-error.ts';
import { failureOf, runPrompt } from '#src/testing/prompt-run.ts';
import { faker } from '@faker-js/faker';

const CLEAR_SCREEN = '\x1b[2J\x1b[3J\x1b[H';
const mnemonic = faker.helpers
  .multiple(() => faker.string.alpha({ casing: 'lower', length: { min: 3, max: 8 } }), { count: 24 })
  .join(' ');

const CELL_PATTERN = /(\d+\.)\s+([a-z]+)/gu;

describe('formatSeed', () => {
  const rows = formatSeed(mnemonic).split('\n');
  const words = mnemonic.split(' ');

  it('prints 6 rows of 4 numbered words, 1. to 24., row by row', () => {
    expect(rows).toHaveLength(6);
    const cells = rows.flatMap((row) => [...row.matchAll(CELL_PATTERN)].map((match) => `${match[1]} ${match[2]}`));
    expect(cells).toEqual(words.map((word, index) => `${index + 1}. ${word}`));
  });

  it('aligns the columns of every row', () => {
    const starts = rows.map((row) => [...row.matchAll(CELL_PATTERN)].map((match) => match.index ?? -1));
    expect(starts.every((row) => row.length === 4)).toBe(true);
    for (const row of starts) {
      expect(row).toEqual(starts[0] ?? []);
    }
  });

  it('leaves no trailing space', () => {
    for (const row of rows) {
      expect(row).toBe(row.trimEnd());
    }
  });
});

describe('showSeed', () => {
  it('prints the grid and the paper note, then clears the screen after "done"', async () => {
    const result = await runPrompt(['done\r'], (io) => showSeed(mnemonic, io));
    expect(result.settled.status).toBe('fulfilled');
    expect(result.screen).toContain(formatSeed(mnemonic));
    expect(result.screen).toContain('Write these 24 words down on paper');
    expect(result.screen).toContain('Never type them into a computer or photograph them');
    expect(result.screen).toEndWith(`done\n${CLEAR_SCREEN}`);
  });

  it('asks again after "don" and clears only once', async () => {
    const result = await runPrompt(['don\r', 'done\r'], (io) => showSeed(mnemonic, io));
    expect(result.settled.status).toBe('fulfilled');
    expect(result.screen.match(/Type "done"/gu)).toHaveLength(2);
    expect(result.screen.split(CLEAR_SCREEN)).toHaveLength(2);
    expect(result.screen).toEndWith(CLEAR_SCREEN);
  });

  it('clears the screen when cancelled, so the words leave the scrollback', async () => {
    const result = await runPrompt(['\u0003'], (io) => showSeed(mnemonic, io));
    expect(failureOf(result)).toBeInstanceOf(InputCancelledError);
    expect(result.screen).toEndWith(CLEAR_SCREEN);
  });
});

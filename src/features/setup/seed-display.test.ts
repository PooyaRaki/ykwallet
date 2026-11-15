import { asError } from '#src/testing/as-error.ts';
import { fakeMnemonic } from '#src/testing/faker.ts';
import { expect, describe, test as it } from 'vitest';
import { EMOJI } from '#src/terminal/style.constants.ts';
import { RawTerminal } from '#src/terminal/raw-terminal.ts';
import { FakeTerminal } from '#src/testing/fake-terminal.ts';
import { failureOf, runPrompt } from '#src/testing/prompt-run.ts';
import { CLEAR_SCREEN } from '#src/features/setup/setup.constants.ts';
import { showSeed, formatSeed } from '#src/features/setup/seed-display.ts';
import { InputCancelledError } from '#src/terminal/input-cancelled-error.ts';

const mnemonic = fakeMnemonic();

const CELL_PATTERN = /\d+\.\s+[a-z]+/gu;
const CELL_PADDING = /\s+/u;

describe('formatSeed', () => {
  const rows = formatSeed(mnemonic).split('\n');
  const words = mnemonic.split(' ');

  it('prints 6 rows of 4 numbered words, 1. to 24., row by row', () => {
    expect(rows).toHaveLength(6);
    const cells = rows.flatMap((row) =>
      [...row.matchAll(CELL_PATTERN)].map(([cell]) => cell.replace(CELL_PADDING, ' ')),
    );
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
    for (const row of formatSeed(mnemonic).split('\n')) {
      expect(result.screen).toContain(`│ ${row}`);
    }
    expect(result.screen).toContain(`${EMOJI.seed} Recovery phrase (24 words)`);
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

  it.each(['yes', 'ok', 'Done', 'donee'])('asks again after the non-answer %p, then accepts "done"', async (typed) => {
    const result = await runPrompt([`${typed}\r`, 'done\r'], (io) => showSeed(mnemonic, io));
    expect(result.settled.status).toBe('fulfilled');
    expect(result.screen.match(/Type "done"/gu)).toHaveLength(2);
    expect(result.screen).toEndWith(`done\n${CLEAR_SCREEN}`);
  });

  it('clears the screen when cancelled, so the words leave the scrollback', async () => {
    const result = await runPrompt(['\u0003'], (io) => showSeed(mnemonic, io));
    expect(failureOf(result)).toBeInstanceOf(InputCancelledError);
    expect(result.screen).toEndWith(CLEAR_SCREEN);
  });

  it('fails, and still clears the screen, when stdin ends at the prompt (no endless re-asking)', async () => {
    const terminal = new FakeTerminal().willEmit('end');
    const raw = RawTerminal.open(terminal, { onInterrupt: terminal.pause.bind(terminal), drainMs: 0 });
    const [settled] = await Promise.allSettled([showSeed(mnemonic, { terminal: raw, stderr: terminal.screen })]);
    raw.close();
    expect(settled.status).toBe('rejected');
    expect(settled.status === 'rejected' ? asError(settled.reason).message : '').toBe('Terminal input closed');
    expect(terminal.screen.text).toEndWith(CLEAR_SCREEN);
  });
});

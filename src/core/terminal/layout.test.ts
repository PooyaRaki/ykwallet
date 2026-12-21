import { faker } from '@faker-js/faker';
import { expect, describe, test as it } from 'vitest';
import { styleText, stripVTControlCharacters } from 'node:util';
import { FakeColorOutput } from '#src/testing/fake-color-output.ts';
import { painterFor, plainPaint } from '#src/core/terminal/painter.ts';
import { EMOJI, HEADING_WIDTH } from '#src/core/terminal/terminal.constants.ts';
import { drawBox, bulletLines, displayWidth, sectionHeading } from '#src/core/terminal/layout.ts';

/**
 * Splits drawn text into its screen lines, without the final newline.
 *
 * @param {string} text - Text ending with a newline.
 *
 * @returns {string[]} The lines, escape codes removed.
 */
function screenLines(text: string): string[] {
  return stripVTControlCharacters(text).slice(0, -1).split('\n');
}

describe('sectionHeading', () => {
  it('draws the title in a rule of the heading width, after a blank line', () => {
    const title = `${EMOJI.key} ${faker.lorem.words(3)}`;
    const heading = sectionHeading(title, plainPaint);
    expect(heading).toStartWith(`\n── ${title} ─`);
    expect(heading).toEndWith('─\n');
    expect(displayWidth(heading.trim())).toBe(HEADING_WIDTH);
  });

  it('keeps a short rule after a title longer than the heading width', () => {
    const title = faker.string.alpha(HEADING_WIDTH);
    expect(sectionHeading(title, plainPaint)).toBe(`\n── ${title} ──\n`);
  });
});

describe('bulletLines', () => {
  it('puts a bullet before a one-line item', () => {
    const line = faker.lorem.sentence();
    expect(bulletLines([line])).toStrictEqual([`  • ${line}`]);
  });

  it('indents the other lines of an item under its text', () => {
    const [first, second, third] = [faker.lorem.sentence(), faker.lorem.sentence(), faker.lorem.sentence()];
    expect(bulletLines([first, second, third])).toStrictEqual([`  • ${first}`, `    ${second}`, `    ${third}`]);
  });
});

describe('drawBox', () => {
  it('draws every row with the same width, emojis and colour included', () => {
    const paint = painterFor(new FakeColorOutput());
    const lines = [
      `${EMOJI.party} ${faker.lorem.words(2)}`,
      '',
      paint(faker.lorem.sentence(), 'value'),
      faker.lorem.word(),
    ];
    const rows = screenLines(drawBox(lines, { title: `${EMOJI.safe} ${faker.lorem.word()}`, role: 'success' }, paint));
    expect(rows).toHaveLength(lines.length + 2);
    const widths = new Set(rows.map(displayWidth));
    expect(widths.size).toBe(1);
    expect(rows[0]).toStartWith('╭─ ');
    expect(rows.at(-1)).toStartWith('╰');
    expect(rows[1]).toStartWith('│ ');
    expect(rows[1]).toEndWith(' │');
  });

  it('widens the box to fit a title longer than every line', () => {
    const title = faker.string.alpha({ length: 40 });
    const [top, row, bottom] = screenLines(drawBox([faker.string.alpha(3)], { title, role: 'danger' }, plainPaint));
    expect(top).toBe(`╭─ ${title} ─╮`);
    expect(displayWidth(row ?? '')).toBe(displayWidth(top ?? ''));
    expect(displayWidth(bottom ?? '')).toBe(displayWidth(top ?? ''));
  });

  it('draws a plain top border without a title', () => {
    const line = faker.lorem.word();
    expect(drawBox([line], { role: 'muted' }, plainPaint)).toBe(
      `╭${'─'.repeat(line.length + 2)}╮\n│ ${line} │\n╰${'─'.repeat(line.length + 2)}╯\n`,
    );
  });
});

describe('displayWidth', () => {
  it('counts one column per ASCII character', () => {
    const text = faker.lorem.sentence();
    expect(displayWidth(text)).toBe(text.length);
  });

  it('counts every emoji of the set as two columns', () => {
    for (const emoji of Object.values(EMOJI)) {
      expect(displayWidth(emoji)).toBe(2);
    }
  });

  it('ignores escape codes', () => {
    const text = faker.lorem.word();
    expect(displayWidth(styleText(['bold', 'red'], text, { validateStream: false }))).toBe(text.length);
  });

  it('counts box-drawing characters as one column', () => {
    expect(displayWidth('╭─│╯')).toBe(4);
  });
});

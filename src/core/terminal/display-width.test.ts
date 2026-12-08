import { styleText } from 'node:util';
import { faker } from '@faker-js/faker';
import { expect, describe, test as it } from 'vitest';
import { EMOJI } from '#src/core/terminal/style.constants.ts';
import { displayWidth } from '#src/core/terminal/display-width.ts';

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

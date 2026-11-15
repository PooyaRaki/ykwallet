import { faker } from '@faker-js/faker';
import { fakeReaderName } from '#src/testing/faker.ts';
import { char, escaped } from '#src/testing/unicode.ts';
import { expect, describe, test as it } from 'bun:test';
import { toPrintable } from '#src/shared/text/printable.ts';
import { PRINTABLE_ASCII, CODE_POINT as CP } from '#src/testing/testing.constants.ts';

describe('toPrintable', () => {
  it('keeps printable ASCII and printable Unicode unchanged', () => {
    const ascii = faker.string.fromCharacters(PRINTABLE_ASCII, { min: 1, max: 64 });
    expect(toPrintable(ascii)).toBe(ascii);
    const readerName = fakeReaderName();
    expect(toPrintable(readerName)).toBe(readerName);
    const message = 'PIN must be 6\u2013127 bytes \u2026 \u00e9';
    expect(toPrintable(message)).toBe(message);
  });

  it.each([
    ['ESC', CP.ESC],
    ['CR', CP.CR],
    ['LF', CP.LF],
    ['TAB', CP.TAB],
    ['BEL', CP.BEL],
    ['DEL', CP.DEL],
    ['C1 CSI', CP.CSI],
    ['a right-to-left override', CP.RIGHT_TO_LEFT_OVERRIDE],
    ['a zero-width space', CP.ZERO_WIDTH_SPACE],
    ['a line separator', CP.LINE_SEPARATOR],
    ['a paragraph separator', CP.PARAGRAPH_SEPARATOR],
    ['a no-break space', CP.NBSP],
    ['a lone surrogate', CP.LONE_SURROGATE],
    ['a private-use character', CP.PRIVATE_USE],
    ['an unassigned code point', CP.UNASSIGNED],
  ])('escapes %s', (_name, codePoint) => {
    const [before, after] = [faker.lorem.word(), faker.lorem.word()];
    expect(toPrintable(`${before}${char(codePoint)}[2J${after}`)).toBe(`${before}${escaped(codePoint)}[2J${after}`);
  });

  it('escapes every unprintable character of a string', () => {
    const word = faker.lorem.word();
    expect(toPrintable(`${char(CP.ESC)}${word}${char(CP.CR)}${char(CP.RIGHT_TO_LEFT_OVERRIDE)}`)).toBe(
      `${escaped(CP.ESC)}${word}${escaped(CP.CR)}${escaped(CP.RIGHT_TO_LEFT_OVERRIDE)}`,
    );
  });
});

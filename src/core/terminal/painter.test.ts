import { faker } from '@faker-js/faker';
import { stripVTControlCharacters } from 'node:util';
import { expect, describe, test as it } from 'vitest';
import { FakeOutput } from '#src/testing/fake-output.ts';
import { FakeColorOutput } from '#src/testing/fake-color-output.ts';
import type { StyleRole } from '#src/core/terminal/terminal.types.ts';
import { painterFor, plainPaint } from '#src/core/terminal/painter.ts';
import { STYLE_FORMAT } from '#src/core/terminal/terminal.constants.ts';

/**
 * Picks a random style role.
 *
 * @returns {StyleRole} One of the roles of `STYLE_FORMAT`.
 */
function fakeRole(): StyleRole {
  return faker.helpers.arrayElement(Object.keys(STYLE_FORMAT).filter((key): key is StyleRole => key in STYLE_FORMAT));
}

describe('painterFor', () => {
  it('leaves text plain for an output without colour support', () => {
    const text = faker.lorem.sentence();
    expect(painterFor(new FakeOutput())).toBe(plainPaint);
    expect(painterFor(new FakeOutput())(text, fakeRole())).toBe(text);
  });

  it('leaves text plain when the stream says it shows no colour', () => {
    const text = faker.lorem.sentence();
    expect(painterFor({ write: () => undefined, hasColors: () => false })(text, fakeRole())).toBe(text);
  });

  it('wraps text in escape codes for a colour stream', () => {
    const text = faker.lorem.sentence();
    const painted = painterFor(new FakeColorOutput())(text, fakeRole());
    expect(painted).not.toBe(text);
    expect(painted).toStartWith('\x1b[');
    expect(stripVTControlCharacters(painted)).toBe(text);
  });

  it.each([
    ['bitcoin', '\x1b[38;2;247;147;26m', '\x1b[33m'],
    ['ethereum', '\x1b[38;2;98;126;234m', '\x1b[94m'],
  ] as const)('paints %s in its brand colour, or the nearest basic one without true colour', (role, brand, basic) => {
    const text = faker.lorem.word();
    const basicOutput = {
      write: (): undefined => undefined,
      hasColors: (count?: number): boolean => (count ?? 16) <= 16,
    };
    expect(painterFor(new FakeColorOutput())(text, role)).toContain(`${brand}${text}`);
    expect(painterFor(basicOutput)(text, role)).toContain(`${basic}${text}`);
  });
});

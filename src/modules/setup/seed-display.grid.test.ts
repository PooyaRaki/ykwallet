import { faker } from '@faker-js/faker';
import { it, expect, describe } from 'vitest';
import { fakeWordIndices } from '#src/testing/faker.ts';
import { wordlist } from '@scure/bip39/wordlists/english.js';
import { gridRows, fillSlots } from '#src/modules/setup/seed-display.ts';

const SLOT = '\u0000'.repeat(8);
const MISMATCH = 'The seed grid does not fit the words';

/**
 * Builds screen bytes with the given number of word slots, separated by random text.
 *
 * @param {number} slots - How many slots the screen holds.
 *
 * @returns {Buffer} The screen bytes, in a buffer of their own.
 */
function screenWithSlots(slots: number): Buffer {
  const parts = faker.helpers.multiple(() => faker.string.alpha({ length: { min: 1, max: 6 } }), {
    count: slots + 1,
  });
  return Buffer.from(parts.join(SLOT));
}

describe('gridRows', () => {
  it('lays out one numbered slot per word, 4 to a row, and no word', () => {
    const count = faker.helpers.arrayElement([12, 15, 18, 21, 24]);

    const rows = gridRows(count);

    expect(rows).toHaveLength(Math.ceil(count / 4));
    expect(rows.join('\n').split(SLOT)).toHaveLength(count + 1);
    const numberWidth = `${count}.`.length;
    expect(rows[0]).toContain(`${'1.'.padEnd(numberWidth)} ${SLOT}`);
  });
});

describe('fillSlots', () => {
  it('writes each word over its slot, padded with spaces to the slot width', () => {
    const words = fakeWordIndices(faker.number.int({ min: 1, max: 24 }));
    const screen = screenWithSlots(words.length);

    fillSlots(screen, words);

    const filled = screen.toString('ascii');
    expect(filled).not.toContain('\u0000');
    for (const index of words) {
      expect(filled).toContain((wordlist[index] ?? '').padEnd(8));
    }
  });

  it('refuses a screen with a slot left over, so no empty cell is ever shown', () => {
    const words = fakeWordIndices(faker.number.int({ min: 1, max: 23 }));

    expect(() => fillSlots(screenWithSlots(words.length + 1), words)).toThrow(MISMATCH);
  });

  it('refuses a screen with fewer slots than words', () => {
    const words = fakeWordIndices(faker.number.int({ min: 2, max: 24 }));

    expect(() => fillSlots(screenWithSlots(words.length - 1), words)).toThrow(MISMATCH);
  });

  it('refuses a word index outside the wordlist', () => {
    const words = fakeWordIndices(1);
    words[0] = faker.number.int({ min: 2048, max: 65_535 });

    expect(() => fillSlots(screenWithSlots(1), words)).toThrow(MISMATCH);
  });
});

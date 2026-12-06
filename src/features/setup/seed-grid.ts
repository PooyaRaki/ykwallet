// The seed grid's layout and its words: the layout holds only numbers, spaces and NUL slots, and the words are written
// over the slots in a byte buffer, so they never exist as a string.
import { wordlist } from '@scure/bip39/wordlists/english.js';
import { SETUP_MESSAGES } from '#src/features/setup/setup.messages.ts';
import { SEED_COLUMNS, SEED_WORD_SLOT, MAX_WORD_LENGTH } from '#src/features/setup/setup.constants.ts';

/**
 * Lays out the rows of the seed grid, numbered cells 4 to a row, with a NUL slot where each word goes.
 *
 * @param {number} wordCount - How many words the grid holds.
 *
 * @returns {string[]} The rows; they hold no word, only numbers, spaces and slots.
 */
export function gridRows(wordCount: number): string[] {
  const numberWidth = `${wordCount}.`.length;
  const cells = Array.from(
    { length: wordCount },
    (_, index) => `${`${index + 1}.`.padEnd(numberWidth)} ${SEED_WORD_SLOT}`,
  );
  const rows: string[] = [];
  for (let start = 0; start < cells.length; start += SEED_COLUMNS) {
    rows.push(`  ${cells.slice(start, start + SEED_COLUMNS).join('  ')}`);
  }
  return rows;
}

/**
 * Writes each word over the next slot of a laid-out screen, padded with spaces to the slot width.
 *
 * @param {Buffer} screen - The laid-out screen bytes; changed in place.
 * @param {Uint16Array} words - Indices into the English wordlist, one per slot; left unchanged.
 *
 * @throws {Error} If a word is missing or too long for its slot, or the slots and words do not match up.
 */
export function fillSlots(screen: Buffer, words: Uint16Array): void {
  let from = 0;
  for (const index of words) {
    const word = wordlist[index];
    const slot = screen.indexOf(SEED_WORD_SLOT, from, 'utf8');
    if (word === undefined || word.length > MAX_WORD_LENGTH || slot < 0) {
      throw new Error(SETUP_MESSAGES.seedGridMismatch);
    }
    screen.fill(' ', slot, slot + MAX_WORD_LENGTH);
    screen.write(word, slot, 'ascii');
    from = slot + MAX_WORD_LENGTH;
  }
  if (screen.indexOf(SEED_WORD_SLOT, from, 'utf8') >= 0) {
    throw new Error(SETUP_MESSAGES.seedGridMismatch);
  }
}

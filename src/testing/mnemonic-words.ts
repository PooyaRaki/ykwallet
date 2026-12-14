import { wordlist } from '@scure/bip39/wordlists/english.js';

/**
 * Turns a mnemonic string into the word indices the setup code works with. Tests only: production code never holds
 * the mnemonic as a string.
 *
 * @param {string} mnemonic - English BIP-39 words separated by single spaces.
 *
 * @returns {Uint16Array} The index of each word in the English wordlist.
 * @throws {TypeError} If a word is not in the English wordlist.
 */
export function wordIndices(mnemonic: string): Uint16Array {
  return Uint16Array.from(mnemonic.split(' '), (word) => {
    const index = wordlist.indexOf(word);
    if (index === -1) {
      throw new TypeError(`Not a BIP-39 English word: ${word}`);
    }
    return index;
  });
}

/**
 * Turns word indices back into the mnemonic string, to compare with a reference library.
 *
 * @param {Uint16Array} words - Indices into the English wordlist.
 *
 * @returns {string} The words separated by single spaces.
 */
export function mnemonicText(words: Uint16Array): string {
  return Array.from(words, (index) => wordlist[index] ?? '?').join(' ');
}
